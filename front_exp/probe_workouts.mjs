const R = process.argv[2];
const { WORKOUTS } = await import(R + '/js/analysis/workouts.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { demoLandmarks } = await import(R + '/tests/helpers.mjs');
const W = 640, H = 480;
for (const id of ['squat', 'lunge', 'pushup']) for (const yaw of [1, 30, 60]) {
  const pipeline = new PosePipeline(), counter = WORKOUTS[id].create(); let t = 0; const prompts = new Set();
  const step = d => { t += 33; const out = counter.update(pipeline.process(demoLandmarks(id, d, { yaw }), t, W, H), t); if (out.prompt) prompts.add(out.prompt + '/' + out.promptKind); };
  for (let i = 0; i < 30; i++) step(0);
  for (const d of [1, 1]) { for (let i = 0; i <= 36; i++) step(d * (i / 36)); for (let i = 0; i < 10; i++) step(d); for (let i = 36; i >= 0; i--) step(d * (i / 36)); for (let i = 0; i < 20; i++) step(0); }
  console.log(id, 'yaw', yaw, 'reps', counter.reps.length, counter.reps.map(r => r.front ? 'F' : Math.round(r.min)).join(','), [...prompts].join(' | '));
}
