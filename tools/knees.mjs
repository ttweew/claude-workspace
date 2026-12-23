// 正對手機看膝蓋有沒有往內夾（12/24，js/analysis/form.js 的 cave）：拿公開資料的真人考，每一下都用網站真正的程式（analyzeRecording）
//   抓得到嗎：EC3D，4 位真人照指示故意內夾；3D 骨架投影成手機正面拍的樣子（正對、偏 15°、偏 30°，手機放低、放桌上、站遠一點）
//   會不會冤枉人：EC3D 其他的深蹲、MM-Fit（一般人，沒標對錯）、Mendeley（標做對、做錯，正面和斜 45° 的手機）、Zenodo（標準、太淺、早安式）
// 門檻怎麼訂的、限制：docs/knees.md
// 用法（在專案資料夾）：
//   node tools/knees.mjs datasets [--out 報告.md]
//   資料照各自的文件放：datasets/ec3d/ec3d.json、datasets/mmfit/labels 和 rec、datasets/mendeley/rec、datasets/zenodo-squat；沒有的那一份跳過
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeRecording } from '../js/data/replay-core.js';
import { hasKnees } from '../js/analysis/front-count.js';
import { CAVE } from '../js/analysis/form.js';
import { percentText } from '../js/data/metrics.js';
import { checkSequence, restore, TO_MP, LABELS } from './ec3d-convert.mjs';
import { collect as mmfitSets, HIP_PICKED } from './mmfit.mjs';
import { collect as mendeleyVideos, CAMERA_NAMES, QUALITY_NAMES } from './mendeley.mjs';
import { analyzeFolder as zenodoFolder } from './zenodo-squat.mjs';

// EC3D 拍成手機直拿的畫面：yaw 人偏離正對手機幾度、h 手機多高、d 離多遠（公尺）；角度、焦距和一般手機差不多
export const FRONT = { width: 720, height: 1280, focal: 1100, meter: 1.7 / 0.56 * 0.95 };   // meter：作者的單位站直時頭到腳約 0.56，換成身高約 170 公分
export const SHOTS = [0, 15, 30].flatMap(yaw => [[0.2, 2.5], [1, 2.5], [1, 3.5]].map(([h, d]) => ({ yaw, h, d })));
export function frontView(world, { yaw = 0, h = 1, d = 2.5 } = {}) {
    const { width: W, height: H, focal, meter } = FRONT, a = yaw * Math.PI / 180;
    return world.map(f => TO_MP.map(j => {
        const [x, y, z] = f[j].map(v => v * meter), depth = d - (x * Math.sin(a) + y * Math.cos(a));
        return { x: 0.5 + focal * (x * Math.cos(a) - y * Math.sin(a)) / depth / W, y: 0.5 - focal * (z - h) / depth / H, z: 0, visibility: 0.99 };
    }));
}
// 一段 → 錄製檔；前後各補 1.5 秒站著
export function frontRecording(seq, shot, fps = 30) {
    const raws = frontView(restore(seq.frames, seq.exercise), shot), pad = Math.round(1.5 * fps);
    const all = [...Array(pad).fill(raws[0]), ...raws, ...Array(pad).fill(raws[raws.length - 1])];
    return { meta: { workout: 'squat', videoWidth: FRONT.width, videoHeight: FRONT.height }, frames: all.map((raw, i) => ({ t: Math.round(i * 1000 / fps), raw, world: null })) };
}

// 一堆數到的下 → { reps（面對手機數的）, seen（看了膝蓋的）, cave（報內夾的） }
export function tally(items) {
    const front = items.filter(r => r.front), seen = front.filter(hasKnees);
    return { reps: front.length, seen: seen.length, cave: seen.filter(r => r.errors.includes('cave')).length };
}
const add = (a, b) => ({ reps: a.reps + b.reps, seen: a.seen + b.seen, cave: a.cave + b.cave });
const NONE = { reps: 0, seen: 0, cave: 0 };

// 選門檻時看過的兩位（docs/knees.md）；另外兩位拿來考
export const PICKED = ['Hugues', 'Isinsu'];

// EC3D：{ rows: [{ label, name, picked, ...tally }], skipped }
export async function ec3dRows(sequences) {
    const map = new Map(), skipped = [], who = new Map();
    for (const [i, seq] of sequences.entries()) {
        const why = checkSequence(seq);
        if (why) { skipped.push({ file: 'EC3D 第 ' + (i + 1) + ' 段', why }); continue; }
        if (seq.exercise !== 'SQUAT') continue;
        const picked = PICKED.includes(seq.subject), key = seq.label + '|' + picked, name = LABELS.get('SQUAT').get(seq.label).name;
        for (const shot of SHOTS) {
            const rec = frontRecording(seq, shot), t = tally((await analyzeRecording(rec, FRONT.width, FRONT.height, { workout: 'squat' })).reps);
            const row = map.get(key) || { label: seq.label, name, picked, ...NONE };
            map.set(key, Object.assign(row, add(row, t)));
            if (seq.label !== 3 && t.cave) who.set(name + ' ' + seq.subject, (who.get(name + ' ' + seq.subject) || 0) + t.cave);
        }
    }
    return { rows: [...map.values()].sort((a, b) => a.label - b.label || b.picked - a.picked), skipped, who };
}

const line = cells => '| ' + cells.join(' | ') + ' |';
const share = t => t.cave + '／' + t.seen + (t.seen ? '（' + percentText(t.cave / t.seen) + '）' : '');

// parts：{ ec3d, mmfit, mendeley, zenodo }，沒有的是 null
export function reportLines({ ec3d = null, mmfit = null, mendeley = null, zenodo = null, missing = [] }) {
    const out = ['# 正對手機看膝蓋有沒有往內夾：公開資料', '',
        '內夾：蹲下去時兩膝的左右距離比兩腳踝窄 ' + Math.round(CAVE * 100) + '% 以上、持續 0.4 秒。只看「看了膝蓋」的那幾下；斜著站、膝蓋看不清楚的不判斷。', ''];
    const blamed = new Map(), note = (key, n) => { if (n) blamed.set(key, (blamed.get(key) || 0) + n); };
    if (ec3d) {
        out.push('## 1. 故意內夾的抓得到嗎（EC3D，每一段換 ' + SHOTS.length + ' 種拍法）', '', line(['標籤', '哪兩位', '看了膝蓋／數到', '報內夾']), line(['---', '---', '---', '---']));
        for (const r of ec3d.rows) out.push(line([r.name, r.picked ? '選門檻時看過的' : '沒看過的', r.seen + '／' + r.reps, share(r)]));
        for (const [k, n] of ec3d.who) note('EC3D ' + k, n);
        out.push('');
    }
    const rows = [];
    if (mmfit) for (const side of ['A', 'B']) for (const picked of [true, false]) {
        const sets = mmfit.sets.filter(s => s.sides[side] && HIP_PICKED.includes(s.session) === picked);
        const t = sets.map(s => { const x = tally(s.sides[side].items); note('MM-Fit ' + s.session + ' ' + side, x.cave); return x; }).reduce(add, NONE);
        rows.push(['MM-Fit（' + (picked ? '選門檻時看過的' : '沒看過的') + '錄影）', '面對手機、斜著', '沒標對錯', side, t]);
    }
    if (mendeley) for (const camera of ['front', 'diagonal']) for (const quality of ['good', 'bad']) for (const side of ['A', 'B']) {
        const list = mendeley.videos.filter(v => v.camera === camera && v.quality === quality && v.sides[side]);
        const t = list.map(v => { const x = tally(v.sides[side].items); note('Mendeley ' + v.subject + ' ' + CAMERA_NAMES[camera] + ' ' + QUALITY_NAMES[quality] + ' ' + side, x.cave); return x; }).reduce(add, NONE);
        rows.push(['Mendeley', CAMERA_NAMES[camera] + '的手機', QUALITY_NAMES[quality], side, t]);
    }
    if (zenodo) for (const folder of new Set(zenodo.results.map(r => r.folder))) {
        const list = zenodo.results.filter(r => r.folder === folder);
        const t = list.map(r => { const x = tally(r.items); note('Zenodo ' + folder + ' ' + r.subject, x.cave); return x; }).reduce(add, NONE);
        rows.push(['Zenodo', '斜前方', folder, 'A', t]);
    }
    if (rows.length) {
        out.push('## 2. 沒有故意內夾的，會不會被冤枉', '', 'A 是 MediaPipe lite、B 是 YOLO26n。', '', line(['資料', '拍法', '標的', '模型', '看了膝蓋／數到', '報內夾']), line(Array(6).fill('---')));
        for (const [data, how, truth, side, t] of rows) out.push(line([data, how, truth, side, t.seen + '／' + t.reps, share(t)]));
        const good = rows.filter(r => r[2] === '做對' || r[2] === '00_Standard').map(r => r[4]).reduce(add, NONE);
        out.push('', '標「做對」「標準」的加起來 ' + share(good) + '。', '');
    }
    if (blamed.size) out.push('## 3. 報了內夾的是誰', '', ...[...blamed].sort((a, b) => b[1] - a[1]).map(([k, n]) => '- ' + k + '：' + n + ' 下'), '');
    const skipped = [ec3d, mmfit, mendeley, zenodo].filter(Boolean).flatMap(x => x.skipped).filter(s => !/_run\.json$/.test(s.file));    // _run：自動跑模型對照頁時另外存的
    if (missing.length) out.push('沒有這些資料，跳過：' + missing.join('、') + '。', '');
    if (skipped.length) out.push('## 沒算進來的', '', ...skipped.map(s => '- ' + s.file + '：' + s.why), '');
    return out;
}

export async function main(args) {
    const at = args.indexOf('--out'), out = at >= 0 ? args[at + 1] : null, [base] = at >= 0 ? args.filter((_, i) => i !== at && i !== at + 1) : args;
    if (!base || (at >= 0 && !out)) {
        console.error('用法：node tools/knees.mjs datasets [--out 報告.md]（資料放哪裡見 docs/knees.md）');
        process.exitCode = 1;
        return;
    }
    const missing = [], get = async (name, run) => {
        try {
            return await run();
        } catch (err) {
            if (err.code !== 'ENOENT') throw err;
            missing.push(name);
            return null;
        }
    };
    const parts = {
        ec3d: await get('EC3D', async () => ec3dRows(JSON.parse(await readFile(join(base, 'ec3d', 'ec3d.json'), 'utf8')).sequences)),
        mmfit: await get('MM-Fit', () => mmfitSets(join(base, 'mmfit', 'labels'), join(base, 'mmfit', 'rec'), 'squats')),
        mendeley: await get('Mendeley', () => mendeleyVideos(join(base, 'mendeley', 'rec'), info => info.exercise === 'squat' && info.camera !== 'side')),
        zenodo: await get('Zenodo', async () => {
            const r = await zenodoFolder(join(base, 'zenodo-squat'));
            return r.results.length ? r : (missing.push('Zenodo'), null);
        })
    };
    const text = reportLines({ ...parts, missing }).join('\n') + '\n';
    if (out) await writeFile(out, text);
    else console.log(text);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
