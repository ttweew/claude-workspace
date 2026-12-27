import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { AutoSwitch } = await imp('js/analysis/auto-mode.js'), { ActivityMeter, ActivityDisplay } = await imp('js/analysis/activity.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { demoLandmarks } = await imp('tests/helpers.mjs');
for (const k of [0.2, 0.24, 0.26, 0.28, 0.3, 0.32, 0.34, 0.36, 0.4]) {
    const fr = []; const add = d => fr.push({ t: Math.round(fr.length * 1000 / 30), raw: demoLandmarks('squat', d) });
    for (let i = 0; i < 90; i++) add(0);
    for (let r = 0; r < 10; r++) { for (let i = 0; i <= 30; i++) add(k * i / 30); for (let i = 0; i < 10; i++) add(k); for (let i = 0; i <= 30; i++) add(k * (1 - i / 30)); for (let i = 0; i < 20; i++) add(0); }
    const pipe = new PosePipeline(), m = new ActivityMeter(), d = new ActivityDisplay(), a = new AutoSwitch(); let st = null, low = 180, pend = 0; const seen = {};
    for (const f of fr) { const p = pipe.process(f.raw, f.t, 640, 480); low = Math.min(low, p.angles.RIGHT_KNEE ?? 180, p.angles.LEFT_KNEE ?? 180); const s = d.update(m.update(p, f.t)); if (s) seen[s.label] = (seen[s.label] || 0) + 1; const c = a.update(p, f.t, s, 'free', true); if (c) { st = [f.t / 1000, c.workout]; break; } if (a.pending) pend++; }
    console.log(k, '膝蓋最低', Math.round(low), '開始', st, '等', pend, JSON.stringify(seen));
}
