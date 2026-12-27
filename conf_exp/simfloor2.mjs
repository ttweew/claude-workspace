// 模擬的人做伏地挺身（趴地上、手撐桌子），選的卻是深蹲、弓箭步：數到幾下。node simfloor.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs'), { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
let seed = 40;
for (const [what, desk, pos] of [['趴地上', 0, P.lyingAt], ['撐椅子', 0.45, (d, yaw) => ({ x: 0, z: d, yaw })], ['撐桌子', 0.72, (d, yaw) => ({ x: 0, z: d, yaw })]]) for (const w of ['squat', 'lunge']) {
    const out = [];
    for (const yaw of [0, 45, 90, 135, 180, 225, 270, 315]) { const n = []; for (const cam of Object.values(P.PHONES)) { const at = pos(2.6, yaw), rec = parseRecording(JSON.stringify(P.film([...(process.env.STAND ? [[2, () => ({ pose: P.squat({ knee: 176, hands: '垂著' }), x: 0, z: 2.6, yaw })]] : []), ...Array.from({ length: +(process.env.N || 8) }, () => [2.2, u => ({ pose: P.pushup({ desk, bend: P.hump(u) }), ...at })])], cam, { seed: seed++, workout: w }))), pipe = new PosePipeline(), t = new WorkoutTracker(w); for (const f of rec.frames) t.update(pipe.process(f.raw, f.t, P.FRAME.w, P.FRAME.h), f.t); n.push(t.items.length); } out.push(`${yaw}°:${n.join('/')}`); }
    console.log(what, '選' + w, out.join('  '));
}
