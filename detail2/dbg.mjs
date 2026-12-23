import { pathToFileURL } from 'node:url';
const root = process.argv[2], at = p => import(pathToFileURL(root + '/' + p).href);
const { film, squat, PHONES } = await at('tests/person.mjs');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const ease = t => t * t * (3 - 2 * t), [d, h, u, top] = [3, 1, 2, 1];
const pose = k => ({ pose: squat({ knee: 174 - 100 * k }), x: 0, z: 2.6, yaw: 0 });
const rep = [[d, x => pose(ease(x))], [h, () => pose(1)], [u, x => pose(1 - ease(x))], [top, () => pose(0)]];
const { frames } = film([[2.5, () => pose(0)], ...[1, 2, 3, 4].flatMap(() => rep), [1, () => pose(0)]], PHONES.桌上, { workout: 'squat' });
const pipe = new PosePipeline(), tr = new WorkoutTracker('squat'), t0 = 2500 + 7000 * 3;
const out = [];
for (const f of frames) { const p = pipe.process(f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x, y, z, visibility })), f.t, 480, 640), r = tr.update(p, f.t); if (f.t > t0 + 2600 && f.t < t0 + 4400) out.push(((f.t - t0) / 1000).toFixed(2) + ':' + r.count.value.toFixed(1)); if (r.done) console.log('rep', r.done.n, (r.done.bottom * 1000 - 2500 - 7000 * (r.done.n - 1)) / 1000); }
console.log(out.join(' '));
