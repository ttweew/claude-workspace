const root = process.argv[2];
const { demoLandmarks } = await import(root + '/tests/helpers.mjs');
const { computeAngles } = await import(root + '/js/analysis/angles.js');
for (const d of [0, 0.1, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6]) { const lm = demoLandmarks('squat', d, { yaw: 0 }).map(p => ({ visibility: 1, ...p })); const a = computeAngles(lm, 1280, 720); console.log(d, Math.round(a.LEFT_KNEE), Math.round(a.RIGHT_KNEE)); }
