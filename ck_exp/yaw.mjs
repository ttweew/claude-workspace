import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { film, lunge, PHONES } = await imp('tests/person.mjs'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
const ease = u => u * u * (3 - 2 * u);
for (const where of Object.keys(PHONES)) { const row = [];
  for (const yaw of [0, 25, 45, 60, 70, 80, 90, 100, 120, 135, 155, 180, 225, 270, 315]) {
    const at = p => ({ pose: lunge(p), x: 0, z: 2.8, yaw }), one = front => [[0.9, u => at({ u: ease(u), front, drop: 0.33 })], [0.9, u => at({ u: 1 - ease(u), front, drop: 0.33 })], [0.5, () => at({ u: 0, front })]];
    const { frames } = film([[2.5, () => at({ u: 0 })], ...[1, 2].flatMap(() => [...one('LEFT'), ...one('RIGHT')]), [0.8, () => at({ u: 0 })]], PHONES[where], { workout: 'lunge' }), pipe = new PosePipeline(), t = new WorkoutTracker('lunge');
    for (const f of frames) t.update(pipe.process(f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x, y, z, visibility })), f.t, 480, 640), f.t);
    row.push(yaw + '°' + t.items.map(r => (r.lead === 'LEFT' ? 'L' : r.lead === 'RIGHT' ? 'R' : '－')).join('')); }
  console.log(where.padEnd(4, '　'), row.join(' ')); }
