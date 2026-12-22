import { pathToFileURL } from 'node:url';
const R = process.argv[2]; const imp = p => import(pathToFileURL(R + '/' + p).href);
const { demoLandmarks } = await imp('tests/helpers.mjs'); const { PosePipeline } = await imp('js/skeleton/pipeline.js');
const row = [];
for (let d = 0; d <= 0.3001; d += 0.02) { const p = new PosePipeline(); let a; for (let i = 0; i < 40; i++) a = p.process(demoLandmarks('squat', d), i * 33, 640, 480); row.push(d.toFixed(2) + ':' + Math.round(a.angles.LEFT_KNEE)); }
console.log(row.join(' '));
// 示範動畫的晃動（STABILITY.REFERENCE）
const { WorkoutTracker } = await imp('js/analysis/tracker.js');
for (const id of ['squat', 'lunge']) {
  const pipeline = new PosePipeline(), tracker = new WorkoutTracker(id); let t = 0; const done = [];
  const feed = depth => { const r = tracker.update(pipeline.process(demoLandmarks(id, depth), t, 640, 480), t); if (r.done) done.push([r.done.sway, +(r.done.end - r.done.start).toFixed(2)]); t += 33; };
  for (let i = 0; i < 60; i++) feed(0);
  for (let r = 0; r < 3; r++) { for (let i = 0; i <= 30; i++) feed(i / 30); for (let i = 30; i >= 0; i--) feed(i / 30); for (let i = 0; i < 20; i++) feed(0); }
  console.log(id, JSON.stringify(done));
}
