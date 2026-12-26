const R = process.argv[2];
const { demoLandmarks } = await import(R + '/tests/helpers.mjs');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
for (const d of [0, 0.15, 0.18, 0.2, 0.22, 0.25, 1]) { const p = new PosePipeline(); let q; for (let t = 0; t < 1000; t += 33) q = p.process(demoLandmarks('pushup', d, {}), t, 640, 480); console.log(d, Math.round(q.angles.LEFT_ELBOW), Math.round(q.angles.RIGHT_ELBOW)); }
