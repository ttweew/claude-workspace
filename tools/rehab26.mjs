// REHAB26-ViewAngles（公開資料集，12/27）：同一下深蹲，3 支 iPhone 從不同方向拍 → 從哪個方向拍，數得到、抓得到哪種錯、角度差幾度
//   資料：Zenodo 23018128（Jánošová 等人，2026），只能用在學術、非營利研究。5 個人，人每 10° 轉一次，物理治療師標了每一下對不對、錯在哪裡
//   骨架是作者用 MediaPipe Pose full 算好的（沒有平滑）；平滑、擋鬼點、計次、判斷用網站自己的程式
//   只當考題：不訓練、不拿來調門檻。怎麼算是跑之前寫好的（docs/rehab24.md「怎麼算」）；看過結果才想到的另外寫「事後」
// 用法（在專案資料夾）：把 Segmentation.csv 和解開的 mediapipe/ 放在 datasets/rehab26，然後
//   node tools/rehab26.mjs datasets/rehab26 [--out 報告.md]
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeRecording, VIEW_CODES } from '../js/data/replay-core.js';
import { P } from '../js/skeleton/landmarks.js';
import { angleAt } from '../js/analysis/angles.js';
import { percentText } from '../js/data/metrics.js';
import { readNpy } from './npy.mjs';
import { FPS, LEAD, TAIL, labelOf, countSummary, spread } from './rehab24.mjs';

export const SIZE = { width: 1080, height: 1920 };   // 影片的大小
export const CAMERAS = [1, 2, 3];
// 人轉到 o 度時，每支手機看到的方向：0° 正面、90° 正側面
export const viewAngle = (camera, o) => Math.abs([0, 45, 90][camera - 1] - o);
// 資料標的錯 → 網站的規則；null：網站的深蹲沒有這條規則
export const ERRORS = {
    ERR_LIFTED_HEELS: { name: '腳跟離地', rule: 'heel' }, ERR_KNEES_INSIDE: { name: '膝蓋內夾', rule: 'cave' }, ERR_SHALLOW_SQUAT: { name: '太淺', rule: 'depth' },
    ERR_TORSO_TO_SIDE: { name: '上身歪一邊', rule: null }, ERR_KNEES_FORWARD: { name: '膝蓋超過腳尖', rule: null }
};
// 看的方向分四段：網站的說明是離正側面 25° 以內算側面、35° 以內算斜側面
export const BANDS = [['側面（65°～90°）', v => v >= 65], ['斜側面（55°、60°）', v => v >= 55 && v < 65], ['斜的（25°～50°）', v => v > 20 && v < 55], ['正面（0°～20°）', v => v <= 20]];

const COLUMNS = ['video_id', 'exercise_id', 'person', 'first_frame', 'last_frame', 'person_orientation', 'correctness_score', 'error_description'];
export function parseSegments(text) {
    const [head, ...lines] = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim()).map(l => l.split(';'));
    if (!head || COLUMNS.some(c => !head.includes(c))) throw new Error('這不是 REHAB26-ViewAngles 的 Segmentation.csv');
    const at = c => head.indexOf(c), people = [];
    return lines.map((v, i) => {
        const get = c => v[at(c)], who = get('person');
        if (!people.includes(who)) people.push(who);
        // 人用號碼，不用資料裡的名字
        const r = { video: get('video_id'), exercise: +get('exercise_id'), person: people.indexOf(who) + 1, first: +get('first_frame'), last: +get('last_frame'), turned: +get('person_orientation'),
            correct: get('correctness_score') === '1', error: get('error_description') || null };
        if (!/^ex\d_\w+$/.test(r.video) || !(r.last > r.first && r.first >= 0) || !(r.turned >= 0 && r.turned <= 90) || r.correct === !!r.error) throw new Error('第 ' + (i + 2) + ' 列看不懂');
        return r;
    });
}

// 一組＝同一支影片、同一個方向連續做的；三支手機各一段（和 rehab24.mjs 一樣，前 2 秒、後 1 秒）
export function setsOf(rows) {
    const out = [], videos = new Map();
    for (const r of rows) videos.set(r.video, [...(videos.get(r.video) || []), r]);
    for (const [video, list] of videos) {
        const runs = [];
        for (const r of list.sort((a, b) => a.first - b.first)) {
            const last = runs[runs.length - 1];
            if (last && last[0].turned === r.turned) last.push(r);
            else runs.push([r]);
        }
        runs.forEach((reps, i) => {
            const before = runs[i - 1], after = runs[i + 1];
            const from = Math.max(0, reps[0].first - LEAD, before ? before[before.length - 1].last + 1 : 0), to = Math.min(reps[reps.length - 1].last + TAIL, after ? after[0].first - 1 : Infinity);
            for (const camera of CAMERAS) out.push({ video, exercise: reps[0].exercise, person: reps[0].person, turned: reps[0].turned, camera, v: viewAngle(camera, reps[0].turned), from, to, reps });
        });
    }
    return out;
}

// 骨架檔（格 × 33 點 × [x, y, z, 可信度]）→ 網站的每一格；沒偵測到人（NaN）是 null
//   資料的說明寫 x、y 是像素，檔案裡其實是 0～1 的比例（12/27）：看數字大小分辨，兩種都讀得對
export function framesOf({ shape, data }, set, size = SIZE) {
    const [n, points, k] = shape, frames = [];
    if (points !== 33 || k !== 4) throw new Error('骨架檔應該是 33 點');
    let most = 0;
    for (let i = 0; i < data.length; i += 4 * 97) if (Math.abs(data[i]) > most) most = Math.abs(data[i]);
    const { width, height } = most > 10 ? size : { width: 1, height: 1 };
    for (let f = set.from; f <= Math.min(set.to, n - 1); f++) {
        const raw = Array.from({ length: 33 }, (_, j) => { const i = (f * 33 + j) * 4; return { x: data[i] / width, y: data[i + 1] / height, z: data[i + 2] / width, visibility: data[i + 3] }; });
        frames.push({ t: (f - set.from) * 1000 / FPS, raw: raw.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)) ? raw : null, world: null });
    }
    return frames;
}

// 一格、一條腿：膝蓋幾度、大腿離水平幾度（網站平滑過的點；不管網站當時願不願意看）
function legAt(result, i, side, { width, height }) {
    const pt = name => { const k = (i * 33 + P[side + '_' + name]) * 2; return { x: result.smooth[k] * width, y: result.smooth[k + 1] * height }; };
    const [hip, knee, ankle] = ['HIP', 'KNEE', 'ANKLE'].map(pt);
    if (!result.present[i]) return null;
    return { knee: angleAt({ ...hip, z: 0 }, { ...knee, z: 0 }, { ...ankle, z: 0 }), thigh: Math.atan2(knee.y - hip.y, Math.abs(hip.x - knee.x)) * 180 / Math.PI };
}

// MediaPipe 自己猜的 3D 座標（世界座標，公尺）算的膝蓋：兩腳平均、這一下最低的。網站沒有用，拿來比「用 3D 是不是就不用側面拍」
export function worldKnee({ shape: [n], data }, rep) {
    const at = (f, name) => { const k = (f * 33 + P[name]) * 4; return { x: data[k], y: data[k + 1], z: data[k + 2] }; };
    let low = null;
    for (let f = rep.first; f <= Math.min(rep.last, n - 1); f++) {
        const [l, r] = ['LEFT', 'RIGHT'].map(side => angleAt(at(f, side + '_HIP'), at(f, side + '_KNEE'), at(f, side + '_ANKLE'))), mean = (l + r) / 2;
        if (Number.isFinite(mean) && l !== null && r !== null && (low === null || mean < low)) low = mean;
    }
    return low;
}

// 一組、一支手機 → 標註的每一下：網站數到幾下、說了什麼；另外量那一下兩條腿最低的角度（world：3D 的骨架檔，可省略）
export async function scoreSet(set, npy, size = SIZE, workout = 'squat', world = null) {
    const frames = framesOf(npy, set, size), result = await analyzeRecording({ meta: {}, frames }, size.width, size.height, { workout });
    const counts = set.reps.map(() => 0), extra = [], view = { side: 0, oblique: 0, front: 0, none: 0 }, items = set.reps.map(() => null);
    for (let i = 0; i < result.n; i++) if (set.reps.some(r => set.from + i >= r.first && set.from + i <= r.last)) view[VIEW_CODES[result.view[i]] || 'none']++;
    for (const rep of result.reps) {
        const at = labelOf(rep, set);
        if (at < 0) { extra.push(Math.round(set.from + rep.bottom * FPS)); continue; }
        counts[at]++;
        items[at] = items[at] || rep;
    }
    const lowest = set.reps.map(r => Object.fromEntries(['LEFT', 'RIGHT'].map(side => {
        const list = [];
        for (let i = Math.max(0, r.first - set.from); i <= Math.min(result.n - 1, r.last - set.from); i++) { const a = legAt(result, i, side, size); if (a && a.knee !== null) list.push(a); }
        return [side, list.length ? { knee: Math.min(...list.map(a => a.knee)), thigh: Math.min(...list.map(a => a.thigh)) } : null];
    })));
    // 靠近鏡頭的那條腿：這一下裡，肩、髖、膝、踝看得比較清楚的那一側（被身體擋住的，MediaPipe 的可信度比較低）
    const near = set.reps.map(r => {
        const sum = side => { let s = 0; for (let f = r.first; f <= r.last; f++) { const raw = frames[f - set.from]?.raw; if (raw) for (const k of ['SHOULDER', 'HIP', 'KNEE', 'ANKLE']) s += raw[P[side + '_' + k]].visibility; } return s; };
        return sum('LEFT') >= sum('RIGHT') ? 'LEFT' : 'RIGHT';
    });
    return { set, counts, extra, view, items, lowest, near, world: set.reps.map(r => (world ? worldKnee(world, r) : null)) };
}

// 網站有沒有說這一下有那種錯；沒數到的一下是 null
const says = (rep, rule) => (!rep ? null : rule === 'depth' ? !rep.front && rep.depth !== 'good' : (rep.errors || []).includes(rule));
// 標註的每一下 × 每支手機，攤平
export const repsOf = scored => scored.flatMap(s => s.set.reps.map((label, i) => ({ label, person: s.set.person, turned: s.set.turned, camera: s.set.camera, v: s.set.v, rep: s.items[i], lowest: s.lowest[i], near: s.near[i], world: s.world[i], key: s.set.video + '|' + label.first })));
// 抓到幾下／做錯幾下、做對的誤報幾下；沒數到的一下算漏掉
export function caught(rows, error) {
    const { rule } = ERRORS[error], wrong = rows.filter(r => r.label.error === error), right = rows.filter(r => r.label.correct), seen = right.filter(r => r.rep);
    return { hit: wrong.filter(r => says(r.rep, rule)).length, wrong: wrong.length, alarm: seen.filter(r => says(r.rep, rule)).length, right: seen.length };
}
// 同一下、不同方向：最靠近正側面的那支（v ≥ 70°）當標準，其他支差幾度
export function byDirection(rows) {
    const groups = new Map(), out = [];
    for (const r of rows) groups.set(r.key, [...(groups.get(r.key) || []), r]);
    for (const list of groups.values()) {
        const ref = list.filter(r => r.v >= 70).sort((a, b) => b.v - a.v)[0];
        if (!ref) continue;
        // 正側面那支手機靠近鏡頭的那條腿；同一條腿在別支手機上再量一次
        const side = ref.near;
        for (const r of list) if (r !== ref && r.lowest[side] && ref.lowest[side]) {
            out.push({ person: r.person, v: r.v, knee: r.lowest[side].knee - ref.lowest[side].knee, thigh: r.lowest[side].thigh - ref.lowest[side].thigh });
        }
    }
    return out;
}

// 事後：做對的每一下，看靠近鏡頭的那條腿（網站看的就是這一條），和同一個人在正側面（85° 以上）量到的中位數比
export function fromProfile(rows) {
    const right = rows.filter(r => r.label.correct && r.lowest[r.near]), out = [], mid = list => spread(list).bias;   // bias：有正有負的中位數
    for (const person of new Set(right.map(r => r.person))) {
        const own = right.filter(r => r.person === person), side = own.filter(r => r.v >= 85).map(r => r.lowest[r.near]);
        if (!side.length) continue;
        const knee = mid(side.map(a => a.knee)), thigh = mid(side.map(a => a.thigh));
        for (const r of own) out.push({ person, v: r.v, knee: r.lowest[r.near].knee - knee, thigh: r.lowest[r.near].thigh - thigh, world: r.world === null ? null : r.world - knee });
    }
    return out;
}

const deg = x => (Math.round(x * 10) / 10).toFixed(1) + '°', signed = x => (x >= 0 ? '+' : '−') + deg(Math.abs(x)), line = cells => '| ' + cells.join(' | ') + ' |', head = names => [line(names), line(names.map(() => '---'))];
export function reportLines(scored) {
    const rows = repsOf(scored), out = ['# REHAB26-ViewAngles：從哪個方向拍', '', rows.length / CAMERAS.length + ' 下深蹲 × 3 支手機。看的方向：0° 正面、90° 正側面。', ''], angles = [...new Set(scored.map(s => s.set.v))].sort((a, b) => b - a);
    out.push('## 拍攝方向、次數', '', ...head(['方向', '標註幾下', '網站說側面', '斜側面', '正面', '剛好數到', '漏掉', '數成兩下', '另外多數']));
    for (const v of angles) {
        const list = scored.filter(s => s.set.v === v), sum = { side: 0, oblique: 0, front: 0, none: 0 }, c = countSummary(list);
        for (const s of list) for (const k of Object.keys(sum)) sum[k] += s.view[k];
        const n = Object.values(sum).reduce((a, b) => a + b, 0);
        out.push(line([v + '°', c.reps, ...['side', 'oblique', 'front'].map(k => percentText(sum[k] / n)), c.exact + '（' + percentText(c.exact / c.reps) + '）', c.missed, c.twice, c.extra]));
    }
    out.push('', '## 抓不抓得到錯（抓到／做錯的；做對的誤報）', '', ...head(['錯誤', ...BANDS.map(([name]) => name)]));
    for (const [id, { name, rule }] of Object.entries(ERRORS)) if (rule) out.push(line([name, ...BANDS.map(([, on]) => { const c = caught(rows.filter(r => on(r.v)), id); return c.hit + '／' + c.wrong + '（' + percentText(c.hit / c.wrong) + '）；誤報 ' + c.alarm + '／' + c.right; })]));
    out.push('', '網站沒有這條規則的，網站說了什麼（側面）：', '');
    for (const [id, { name, rule }] of Object.entries(ERRORS)) if (!rule) {
        const list = rows.filter(r => r.v >= 65 && r.label.error === id), told = {};
        for (const r of list) for (const e of (r.rep && r.rep.errors) || []) told[e] = (told[e] || 0) + 1;
        out.push('- ' + name + '（' + list.length + ' 下）：' + (Object.entries(told).map(([e, n]) => e + ' ' + n).join('、') || '沒有說') + '；沒到位 ' + list.filter(r => says(r.rep, 'depth')).length + ' 下');
    }
    const diffs = byDirection(rows), cell = s => (s ? [s.n, deg(s.median), deg(s.p90), signed(s.bias)] : ['0', '—', '—', '—']);
    out.push('', '## 同一下，換個方向量差幾度（和正側面那支手機比）', '', ...head(['方向', '幾下', '大腿：中位數', '九成在', '固定偏', '膝蓋：中位數', '九成在', '固定偏']));
    for (const v of [...new Set(diffs.map(d => d.v))].sort((a, b) => b - a)) {
        const list = diffs.filter(d => d.v === v), t = cell(spread(list.map(d => d.thigh))), k = cell(spread(list.map(d => d.knee)));
        out.push(line([v + '°', t[0], ...t.slice(1), ...k.slice(1)]));
    }
    const own = fromProfile(rows), mid = list => (list.length ? signed(spread(list).bias) : '—');
    out.push('', '## 做對的每一下，每個方向量到的和同一個人在正側面的差幾度（事後；中位數）', '', ...head(['方向', '幾下', '大腿', '膝蓋', '膝蓋：MediaPipe 的 3D']));
    for (const v of [...new Set(own.map(d => d.v))].sort((a, b) => b - a)) {
        const list = own.filter(d => d.v === v);
        out.push(line([v + '°', list.length, mid(list.map(d => d.thigh)), mid(list.map(d => d.knee)), mid(list.map(d => d.world).filter(x => x !== null))]));
    }
    return out;
}

export async function main(args) {
    const at = args.indexOf('--out'), out = at >= 0 ? args[at + 1] : null, rest = at >= 0 ? args.filter((_, i) => i !== at && i !== at + 1) : args;
    if (rest.length !== 1 || (at >= 0 && !out)) {
        console.error('用法：node tools/rehab26.mjs datasets/rehab26 [--out 報告.md]（見 docs/rehab24.md）');
        process.exitCode = 1;
        return;
    }
    const sets = setsOf(parseSegments(await readFile(join(rest[0], 'Segmentation.csv'), 'utf8'))).filter(s => s.exercise === 6), files = new Map(), scored = [];
    for (const set of sets) {
        const [flat, world] = ['2d', '3d'].map(k => join(rest[0], 'mediapipe', 'ex6', set.video + '_cam' + set.camera + '_' + k + '.npy'));
        for (const file of [flat, world]) if (!files.has(file)) files.set(file, existsSync(file) ? await readNpy(file) : null);
        if (files.get(flat)) scored.push(await scoreSet(set, files.get(flat), SIZE, 'squat', files.get(world)));
    }
    const text = reportLines(scored).join('\n') + '\n';
    if (out) await writeFile(out, text);
    else console.log(text);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
