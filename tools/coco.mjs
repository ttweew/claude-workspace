// 角度準不準（12/26）：網站自己的 AI 算的關節角度，和 COCO 的人工標註差幾度
//   COCO（val2017，人工一點一點標的 17 個關節點，標註 CC BY 4.0）：照片是網路上一般人的生活照、運動照，不是照網站說明拍的
//   挑誰、排除誰、算什麼，都是跑之前寫好的（docs/angle-accuracy.md「怎麼算」）；「左右腳認反」是看過照片才加的，另外寫
// 用法（在專案資料夾）：
//   1. node tools/coco.mjs pick <person_keypoints_val2017.json> --out datasets/coco/people.json      挑整條腿都看得到的人
//      node tools/coco.mjs bent <person_keypoints_train2017.json> --out datasets/coco/bent.json      挑兩個膝蓋都彎著的人（第二部分）
//   2. 照片給網站自己的 AI 看，存成 datasets/coco/seen-<模型>*.json、bent-<模型>*.json（test-tools 分支的 angle_exp/coco.mjs，做法和「照片量角器」一樣）
//   3. node tools/coco.mjs datasets/coco [--out 報告.md]
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pointAngle } from '../js/analysis/protractor.js';
import { thighLevel } from '../js/analysis/squat.js';
import { P } from '../js/skeleton/landmarks.js';
import { MODEL_KEYS, profileOf } from '../js/ai/models.js';
import { percentText } from '../js/data/metrics.js';

const NAMES = ['nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear', 'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow', 'left_wrist', 'right_wrist',
    'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle'];
const AT = new Map(NAMES.map((n, i) => [n, i]));
export const SIDES = ['left', 'right'];
export const ANGLES = { knee: ['hip', 'knee', 'ankle'], hip: ['shoulder', 'hip', 'knee'], elbow: ['shoulder', 'elbow', 'wrist'] };
export const MIN_HEIGHT = 200;      // 人的框至少這麼高（像素）：再小，人工標的點差幾個像素，角度就差十幾度
export const SAME_PERSON = 0.15;    // 肩、髖平均差超過框高的 15%：AI 找到的是旁邊的人
// COCO 官方量過，不同的人標同一個關節，位置會差多少（距離 ÷ √人的面積；評分程式 cocoeval.py 的 kpt_oks_sigmas）
export const SIGMA = { hip: 0.107, knee: 0.087, ankle: 0.089 };

const point = (person, name) => { const [x, y, v] = person.points[AT.get(name)]; return { x, y, v }; };
// 人工標的角度：三個點都標「看得到」（2）才算
export function humanAngle(person, side, joint) {
    const pts = ANGLES[joint].map(n => point(person, side + '_' + n));
    return pts.every(p => p.v === 2) ? pointAngle(...pts) : null;
}
const wholeLeg = (person, side) => ['shoulder', 'hip', 'knee', 'ankle'].every(n => point(person, side + '_' + n).v === 2);

// COCO 的標註檔 → 挑出來的人：不是一群人、框高夠、至少有一側肩髖膝踝都標看得到
export const pickPeople = coco => pick(coco, person => SIDES.some(s => wholeLeg(person, s)));
// 第二部分：蹲著、坐著的人。兩條腿的髖膝踝都有標、至少一條都看得到、至少一邊肩膀看得到，兩個膝蓋人工標的都是 50°～120°
export const BENT = [50, 120], LEG = ['hip', 'knee', 'ankle'];
const legPoints = (person, side) => LEG.map(n => point(person, side + '_' + n));
export const pickBent = coco => pick(coco, person => {
    const legs = SIDES.map(s => legPoints(person, s));
    if (legs.flat().some(p => p.v === 0) || !legs.some(l => l.every(p => p.v === 2)) || !SIDES.some(s => point(person, s + '_shoulder').v === 2)) return false;
    return legs.every(l => { const a = pointAngle(...l); return a !== null && a >= BENT[0] && a <= BENT[1]; });
});
function pick(coco, wanted) {
    const names = coco && coco.categories && coco.categories[0] && coco.categories[0].keypoints;
    if (!Array.isArray(names) || names.join() !== NAMES.join()) throw new Error('不是 COCO 的人體關節點標註檔（person_keypoints_*.json）');
    const images = new Map(coco.images.map(i => [i.id, i])), out = [];
    for (const a of coco.annotations) {
        const image = images.get(a.image_id);
        if (a.iscrowd || !image || a.bbox[3] < MIN_HEIGHT) continue;
        const person = { id: a.id, file: image.file_name, width: image.width, height: image.height, box: a.bbox, area: a.area,
            points: NAMES.map((n, i) => a.keypoints.slice(i * 3, i * 3 + 3)) };
        if (wanted(person)) out.push(person);
    }
    return out;
}

// 一個人：AI 看到的（seen：{ view, near, angles, points }，找不到人是 null）和人工標的比
//   回傳 'none'（AI 沒找到人）、'other'（找到旁邊的人），或每一條腿、手的 { joint, side, truth, ai（網站說看不清楚是 null）, view, near, swapped }
export function comparePerson(person, seen) {
    if (!seen) return 'none';
    const ai = name => seen.points[name.toUpperCase()], far = (name, by) => { const p = point(person, name), a = ai(by); return Math.hypot(a[0] - p.x, a[1] - p.y); };
    const torso = SIDES.flatMap(s => [s + '_shoulder', s + '_hip']).filter(n => point(person, n).v > 0);
    if (torso.reduce((sum, n) => sum + far(n, n), 0) / torso.length > SAME_PERSON * person.box[3]) return 'other';
    const rows = [];
    for (const side of SIDES) {
        if (!wholeLeg(person, side)) continue;
        // 左右腳認反（事後加的）：AI 說的左膝、左踝，離人工標的右膝、右踝比較近，而且近一半以上；另一隻腳沒標就看不出來（null）
        const o = side === 'left' ? 'right' : 'left', legs = ['knee', 'ankle'];
        const total = (from, to) => legs.reduce((sum, n) => sum + far(to + '_' + n, from + '_' + n), 0);
        const swapped = legs.every(n => point(person, o + '_' + n).v > 0) ? total(side, o) < total(side, side) * 0.5 : null;
        for (const joint of Object.keys(ANGLES)) {
            const truth = humanAngle(person, side, joint);
            if (truth === null) continue;
            const angle = seen.angles[(side + '_' + joint).toUpperCase()];
            rows.push({ id: person.id, joint, side, truth, ai: Number.isFinite(angle) ? angle : null, view: seen.view, near: seen.near === side.toUpperCase(), swapped });
        }
    }
    return rows;
}

// 差幾度：幾筆、中位數、平均、九成在幾度以內、10° 以內的比例、固定偏大或偏小（中位數）
export function summary(diffs) {
    if (!diffs.length) return null;
    const n = diffs.length, size = diffs.map(Math.abs).sort((a, b) => a - b), signed = [...diffs].sort((a, b) => a - b);
    const at = (list, p) => list[Math.min(n - 1, Math.floor(p * n))];
    return { n, median: at(size, 0.5), mean: size.reduce((a, b) => a + b, 0) / n, p90: at(size, 0.9), within10: size.filter(v => v <= 10).length / n, bias: at(signed, 0.5) };
}

const sideView = r => r.view === 'side' || r.view === 'oblique';
export const GROUPS = [
    ['main', '膝蓋：靠近鏡頭那一側、側面或斜側面（主要）', r => r.joint === 'knee' && r.near && sideView(r)],
    ['side', '　只看側面', r => r.joint === 'knee' && r.near && r.view === 'side'],
    ['bent', '　膝蓋彎的（人工標的不到 120°）', r => r.joint === 'knee' && r.near && sideView(r) && r.truth < 120],
    ['straight', '　膝蓋直的（120° 以上）', r => r.joint === 'knee' && r.near && sideView(r) && r.truth >= 120],
    ['all', '膝蓋：所有方向、兩條腿', r => r.joint === 'knee'],
    ['notSwapped', '　拿掉左右腳認反的（事後加的）', r => r.joint === 'knee' && r.swapped !== true],
    ['hip', '髖：靠近鏡頭那一側、側面或斜側面', r => r.joint === 'hip' && r.near && sideView(r)],
    ['elbow', '手肘：靠近鏡頭那一側、側面或斜側面', r => r.joint === 'elbow' && r.near && sideView(r)]
];

// 一個模型的結果；seen：{ 標註的 id: AI 看到的 }
export function compareAll(people, seen) {
    const out = { people: 0, none: 0, other: 0, unseen: 0, rows: [] };
    for (const person of people) {
        if (!Object.prototype.hasOwnProperty.call(seen, person.id)) continue;
        out.people++;
        const r = comparePerson(person, seen[person.id]);
        if (typeof r === 'string') out[r]++;
        else out.rows.push(...r);
    }
    out.knees = out.rows.filter(r => r.joint === 'knee').length;
    out.unseen = out.rows.filter(r => r.joint === 'knee' && r.ai === null).length;
    out.groups = Object.fromEntries(GROUPS.map(([key, , pick]) => [key, summary(out.rows.filter(r => r.ai !== null && pick(r)).map(r => r.ai - r.truth))]));
    return out;
}

// 大腿離水平幾度：網站判斷深蹲到不到位看的就是這個（squat.js），0 是平行、負的是屁股比膝蓋低
const thigh = (hip, knee) => {
    const landmarks = [];
    landmarks[P.LEFT_HIP] = hip;
    landmarks[P.LEFT_KNEE] = knee;
    return thighLevel({ angles: { LEFT_KNEE: 0 }, landmarks, width: 1, height: 1 }, { side: 'LEFT', tilt: 0 });
};
// 第二部分，一個人：網站挑的靠近鏡頭那一側，和人工標的兩條腿裡膝、踝離得近的那一條比（兩條腿交疊時，AI 說的左右常常和人標的相反）
//   不算的回傳為什麼：'none'、'other'、'front'（網站判斷是正面）、'unseen'（網站說看不清楚）、'hidden'（對到的那一條，人也沒有全部看到）
export function compareBent(person, seen) {
    if (!seen) return 'none';
    const ai = name => { const [x, y] = seen.points[name.toUpperCase()]; return { x, y }; }, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const torso = flip => {
        const d = SIDES.flatMap(s => ['shoulder', 'hip'].map(n => [point(person, s + '_' + n), ai((flip ? (s === 'left' ? 'right' : 'left') : s) + '_' + n)])).filter(([h]) => h.v > 0).map(([h, a]) => gap(h, a));
        return d.reduce((a, b) => a + b, 0) / d.length;
    };
    if (Math.min(torso(false), torso(true)) > SAME_PERSON * person.box[3]) return 'other';
    if (!sideView(seen)) return 'front';
    const near = seen.near.toLowerCase(), angle = seen.angles[seen.near + '_KNEE'];
    if (!Number.isFinite(angle)) return 'unseen';
    const [hip, knee, ankle] = LEG.map(n => ai(near + '_' + n)), away = s => gap(point(person, s + '_knee'), knee) + gap(point(person, s + '_ankle'), ankle);
    const side = away('left') <= away('right') ? 'left' : 'right', leg = legPoints(person, side);
    if (!leg.every(p => p.v === 2)) return 'hidden';
    return { id: person.id, side, knee: angle - pointAngle(...leg), thigh: thigh(hip, knee) - thigh(leg[0], leg[1]) };
}
export function compareBentAll(people, seen) {
    const out = { people: 0, none: 0, other: 0, front: 0, unseen: 0, hidden: 0, rows: [] };
    for (const person of people) {
        if (!Object.prototype.hasOwnProperty.call(seen, person.id)) continue;
        out.people++;
        const r = compareBent(person, seen[person.id]);
        if (typeof r === 'string') out[r]++;
        else out.rows.push(r);
    }
    out.knee = summary(out.rows.map(r => r.knee));
    out.thigh = summary(out.rows.map(r => r.thigh));
    return out;
}

// 人工標註自己差幾度：同一條腿，照官方量的誤差（SIGMA，當成常態分布）把三個點各移一下，和原本標的角度差多少。亂數固定，每次一樣
//   rows：[{ id, side }]，side 是人工標的左腿或右腿；of：從髖、膝、踝算出要比的角度
export const kneeOf = (hip, knee, ankle) => pointAngle(hip, knee, ankle);
export const thighOf = (hip, knee) => thigh(hip, knee);
export function labelNoise(people, rows, of = kneeOf, times = 40) {
    let seed = 20261226;
    const next = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, normal = () => Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next());
    const byId = new Map(people.map(p => [p.id, p])), diffs = [];
    for (const r of rows) {
        const person = byId.get(r.id), scale = Math.sqrt(person.area / 2), leg = legPoints(person, r.side), truth = of(...leg);
        for (let i = 0; i < times; i++) diffs.push(of(...leg.map((p, k) => { const d = SIGMA[LEG[k]] * scale; return { x: p.x + d * normal(), y: p.y + d * normal() }; })) - truth);
    }
    return summary(diffs);
}

const deg = v => v.toFixed(1) + '°', line = cells => '| ' + cells.join(' | ') + ' |';
const cells = s => (s ? [s.n, deg(s.median), deg(s.mean), deg(s.p90), percentText(s.within10), (s.bias >= 0 ? '+' : '−') + deg(Math.abs(s.bias))] : ['0', '—', '—', '—', '—', '—']);
const HEAD = [line(['', '幾筆', '中位數', '平均', '九成在', '10° 以內', '固定偏']), line(['---', '---', '---', '---', '---', '---', '---'])];
// models：[{ key, result（compareAll） }]；bent：[{ key, result（compareBentAll） }]
export function reportLines(people, models, bent = [], bentPeople = []) {
    const out = ['# 角度準不準：和 COCO 的人工標註比', '', people.length + ' 個人、' + new Set(people.map(p => p.file)).size + ' 張照片；差幾度＝網站算的－人工標的。', ''];
    for (const { key, result: r } of models) {
        out.push('## ' + profileOf(key).label, '', 'AI 沒找到人 ' + r.none + ' 個、找到旁邊的人 ' + r.other + ' 個，不算。剩下 ' + r.knees + ' 條腿，網站自己說看不清楚、不給角度的 ' + r.unseen + ' 條，也不算。', '',
            ...HEAD, ...GROUPS.map(([k, name]) => line([name, ...cells(r.groups[k])])), '');
    }
    if (models.length) {
        const [, , pick] = GROUPS[0], noise = labelNoise(people, models[0].result.rows.filter(r => r.ai !== null && pick(r)));
        if (noise) out.push('## 人工標註自己差幾度', '', '同樣這些腿，照 COCO 官方量的標註誤差換算，一個人標的膝蓋角度：中位數差 ' + deg(noise.median) + '、平均 ' + deg(noise.mean) + '、九成在 ' + deg(noise.p90) + ' 以內。', '');
    }
    for (const { key, result: r } of bent) {
        out.push('## 第二部分：兩個膝蓋都彎著的人，' + profileOf(key).label, '', r.people + ' 個人；不算的：AI 沒找到人 ' + r.none + '、找到旁邊的人 ' + r.other + '、網站判斷是正面 ' + r.front + '、網站說看不清楚 ' + r.unseen
            + '、對到的那條腿人也沒有全部看到 ' + r.hidden + '。', '', ...HEAD, line(['膝蓋', ...cells(r.knee)]), line(['大腿離水平幾度（判斷深蹲看的）', ...cells(r.thigh)]), '');
    }
    if (bent.length && bentPeople.length && bent[0].result.rows.length) {
        const rows = bent[0].result.rows, knee = labelNoise(bentPeople, rows), up = labelNoise(bentPeople, rows, thighOf);
        out.push('同樣這些腿，一個人標的：膝蓋中位數差 ' + deg(knee.median) + '、平均 ' + deg(knee.mean) + '；大腿中位數差 ' + deg(up.median) + '、平均 ' + deg(up.mean) + '。', '');
    }
    return out;
}

const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
export async function main(args) {
    const at = args.indexOf('--out'), out = at >= 0 ? args[at + 1] : null, rest = at >= 0 ? args.filter((_, i) => i !== at && i !== at + 1) : args;
    const pickers = new Map([['pick', pickPeople], ['bent', pickBent]]), picker = pickers.get(rest[0]);
    if (picker && rest[1] && out) {
        const people = picker(await readJson(rest[1]));
        await writeFile(out, JSON.stringify(people));
        console.log('挑了 ' + people.length + ' 個人、' + new Set(people.map(p => p.file)).size + ' 張照片');
        return;
    }
    if (rest.length !== 1 || picker || (at >= 0 && !out)) {
        console.error('用法：node tools/coco.mjs pick <person_keypoints_val2017.json> --out <people.json>（或 bent <…train2017.json> --out <bent.json>），或 node tools/coco.mjs datasets/coco [--out 報告.md]（見 docs/angle-accuracy.md）');
        process.exitCode = 1;
        return;
    }
    const people = await readJson(join(rest[0], 'people.json')), files = (await readdir(rest[0])).sort();
    // 每個模型看到的；分成好幾份跑的合起來算
    const read = async (list, start, compare) => {
        const out = [];
        for (const key of MODEL_KEYS) {
            const parts = files.filter(f => f === start + key + '.json' || new RegExp('^' + start + key + '-\\d+\\.json$').test(f));
            if (parts.length) out.push({ key, result: compare(list, Object.assign({}, ...await Promise.all(parts.map(f => readJson(join(rest[0], f)))))) });
        }
        return out;
    };
    const models = await read(people, 'seen-', compareAll), bentPeople = files.includes('bent.json') ? await readJson(join(rest[0], 'bent.json')) : [], bent = await read(bentPeople, 'bent-', compareBentAll);
    const text = reportLines(people, models, bent, bentPeople).join('\n') + '\n';
    if (out) await writeFile(out, text);
    else console.log(text);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
