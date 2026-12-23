import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const m = p => import(pathToFileURL(root + '/' + p).href);
const { film, WIDE, hump, squat } = await m('tests/person.mjs');
const { PosePipeline } = await m('js/skeleton/pipeline.js');
const { WorkoutTracker } = await m('js/analysis/tracker.js');
const at = { x: 0, z: 2, yaw: 0 };
const still = s => [s, () => ({ pose: squat(), ...at })];
const rep = [2.4, u => ({ pose: squat({ knee: 174 - 116 * hump(u) }), ...at })];
const rec = film([still(2.5), ...Array.from({ length: 3 }, () => [rep, still(0.3)]).flat(), still(1.5)], { h: 0.1, pitch: 12 }, { frame: WIDE });
const pipe = new PosePipeline(), tr = new WorkoutTracker('squat');
rec.frames.forEach((f, i) => {
    const raw = f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
    const p = pipe.process(raw, f.t, WIDE.w, WIDE.h);
    tr.update(p, f.t);
    if (i % 9 === 0 && f.t < 8500) console.log((f.t / 1000).toFixed(1), 'raw看到', raw.filter(q => q.visibility > 0.5).length, p ? 'view ' + p.view.view + ' 膝 ' + [p.angles.LEFT_KNEE, p.angles.RIGHT_KNEE].map(a => a === null ? '-' : Math.round(a)).join('/') + ' 髖 ' + (p.angles.LEFT_HIP === null ? '-' : Math.round(p.angles.LEFT_HIP)) : '沒有人', '狀態', tr.counter.state, '數到', tr.items.length);
});
