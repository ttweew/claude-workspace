// 網站真的程式：MM-Fit 弓箭步每一組左右比一比；再用模擬的人（左右真的蹲得不一樣深）看抓不抓得到
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const root = process.argv[2], at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const { sidesOf, compareSides } = await at('js/analysis/sides.js');
const dir = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/mmfit/rec2';
const out = { 側面: [], 正面: [], 混: [] }; let sets = 0, none = 0, lead = 0, reps = 0;
for (const f of fs.readdirSync(dir).filter(f => /lunges.*_[AB]\.json$/.test(f)).sort()) {
    const p = parseRecording(fs.readFileSync(dir + '/' + f, 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker('lunge');
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    for (const g of p.frames) tr.update(pipe.process(g.raw, g.t, m.videoWidth, m.videoHeight), g.t);
    sets++; reps += tr.items.length; lead += tr.items.filter(r => r.lead).length;
    const x = sidesOf(tr.items); if (!x) { none++; continue; }
    const c = compareSides(x), front = tr.items.filter(r => r.front).length / tr.items.length;
    out[front > 0.7 ? '正面' : front < 0.3 ? '側面' : '混'].push([c.ratio, f.slice(0, 22), x.left.drop, x.right.drop, c.shallow]);
}
console.log(`MM-Fit ${sets} 組、${reps} 下，看得出哪隻腳在前 ${lead} 下；比不了的 ${none} 組`);
for (const k in out) { const v = out[k].map(x => x[0]).sort((a, b) => a - b); console.log(k, v.length, '組：最少', v[0], '中間', v[v.length >> 1], '｜說一邊比較淺的', out[k].filter(x => x[4]).length); }
console.log(Object.values(out).flat().sort((a, b) => a[0] - b[0]).slice(0, 6).map(x => x.join(' ')).join('\n'));
const { film, lunge, PHONES } = await at('tests/person.mjs');
const ease = t => t * t * (3 - 2 * t);
for (const yaw of [0, 25, 90, 65]) for (const where of Object.keys(PHONES)) {
    const row = [];
    for (const [a, b] of [[0.33, 0.33], [0.33, 0.29], [0.33, 0.25], [0.33, 0.22], [0.2, 0.33]]) {
        const rep = (front, drop) => [[1, u => ({ pose: lunge({ u: ease(u), front, drop }), x: 0, z: 2.8, yaw })], [1, u => ({ pose: lunge({ u: 1 - ease(u), front, drop }), x: 0, z: 2.8, yaw })], [0.6, () => ({ pose: lunge({ u: 0, front }), x: 0, z: 2.8, yaw })]];
        const { frames } = film([[2.5, () => ({ pose: lunge({ u: 0 }), x: 0, z: 2.8, yaw })], ...[1, 2, 3, 4].flatMap(() => [...rep('LEFT', a), ...rep('RIGHT', b)]), [1, () => ({ pose: lunge({ u: 0 }), x: 0, z: 2.8, yaw })]], PHONES[where], { workout: 'lunge' });
        const pipe = new PosePipeline(), tr = new WorkoutTracker('lunge');
        for (const f of frames) tr.update(pipe.process(f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x, y, z, visibility })), f.t, 480, 640), f.t);
        const x = sidesOf(tr.items), c = x && compareSides(x);
        row.push(`真的 ${Math.round(Math.min(a, b) / Math.max(a, b) * 100)}%→${c ? c.ratio + '%' + (c.shallow ? (c.shallow === 'LEFT' ? '左淺' : '右淺') : '') : '比不了(' + tr.items.length + '下,' + tr.items.filter(r => r.lead).length + ')'}`);
    }
    console.log('轉', String(yaw).padStart(2), where, row.join('  '));
}
