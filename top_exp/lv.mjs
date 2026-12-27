import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js'), { squat, film, hump, ease, PHONES, FRAME } = await imp('tests/person.mjs');
const SIDE = { x: 0, z: 2.6, yaw: 180 };
for (const [where, phone] of Object.entries(PHONES)) for (const low of [60, 55]) for (const UP of [176, 144]) {
  const set = [[1.5, () => ({ pose: squat({ knee: 176 }), ...SIDE })], [0.8, v => ({ pose: squat({ knee: 176 - (176 - UP) * ease(v) }), ...SIDE })], ...Array.from({ length: 6 }, () => [1.8, v => ({ pose: squat({ knee: UP - (UP - low) * hump(v) }), ...SIDE })]), [0.8, v => ({ pose: squat({ knee: UP + (176 - UP) * ease(v) }), ...SIDE })], [1, () => ({ pose: squat({ knee: 176 }), ...SIDE })]];
  const p0 = parseRecording(JSON.stringify(film(set, phone, { fps: 30 }))), pipe = new PosePipeline(), t = new WorkoutTracker('squat'); for (const f of p0.frames) t.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t);
  console.log(where, '蹲到', low, '起來到', UP, '大腿', t.items.map(r => r.level.toFixed(1)).join(' '), '膝蓋', t.items.map(r => r.min.toFixed(0)).join(' ')); }
