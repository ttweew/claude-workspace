// 模擬的人照固定節奏做，量出來的下去、停、上來對不對（真的走一遍 AI 後處理和計次）
import { pathToFileURL } from 'node:url';
const root = process.argv[2], at = p => import(pathToFileURL(root + '/' + p).href);
const { film, squat, PHONES } = await at('tests/person.mjs');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { PhaseMeter } = await at('js/analysis/phases.js');
const ease = t => t * t * (3 - 2 * t);
for (const yaw of [0]) for (const fps of [30, 15, 7]) for (const [d, h, u, top] of [[3, 1, 2, 1], [2, 0.5, 1.5, 1], [1, 0.2, 1, 0.4], [0.6, 0, 0.6, 0.2], [0.35, 0, 0.7, 0.5]]) {
    const pose = k => ({ pose: squat({ knee: 174 - 100 * k }), x: 0, z: 2.6, yaw });
    const rep = [[d, x => pose(ease(x))], [Math.max(h, 0.001), () => pose(1)], [u, x => pose(1 - ease(x))], [top, () => pose(0)]];
    const { frames } = film([[2.5, () => pose(0)], ...[1, 2, 3, 4].flatMap(() => rep), [1, () => pose(0)]], PHONES.桌上, { workout: 'squat' });
    const pipe = new PosePipeline(), tr = new WorkoutTracker('squat'), meter = new PhaseMeter();
    let next = 0; const items = [];
    for (const f of frames) {
        if (f.t < next) continue; next += 1000 / fps;
        const p = pipe.process(f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x, y, z, visibility })), f.t, 480, 640), r = tr.update(p, f.t);
        meter.add(r.count.value, f.t); if (r.done) { meter.rep(r.done); items.push(r.done); }
    }
    const g = k => items.map(it => it.phases ? it.phases[k].toFixed(2) : '—').join('/');
    console.log(yaw ? '面對' : '側面', String(fps).padStart(2), '格', `真的 ${d}-${h}-${u}`.padEnd(14), '下去', g('down'), ' 停', g('hold'), ' 上來', g('up'), ' 計次', items.map(it => (it.end - it.start).toFixed(2)).join('/'));
}
