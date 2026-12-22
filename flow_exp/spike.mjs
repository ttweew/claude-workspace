// 腳跟只跳一格：平滑以後高幾格
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), w = 640, h = 480;
const { PosePipeline } = await imp('js/skeleton/pipeline.js'), { HeelBase } = await imp('js/analysis/form.js'), { demoLandmarks } = await imp('tests/helpers.mjs'), { P } = await imp('js/skeleton/landmarks.js'), { poseSide } = await imp('js/skeleton/landmarks.js');
const lm0 = demoLandmarks('squat', 0), shank = Math.hypot((lm0[P.LEFT_KNEE].x - lm0[P.LEFT_ANKLE].x) * w, (lm0[P.LEFT_KNEE].y - lm0[P.LEFT_ANKLE].y) * h);
const pipe = new PosePipeline(), hb = new HeelBase(), raw = HeelBase.prototype.update; let t = 0; const ids = [P.LEFT_HEEL, P.RIGHT_HEEL], out = [];
const step = (d, lift) => { const p = pipe.process(demoLandmarks('squat', d).map((q, i) => ids.includes(i) ? { ...q, y: q.y - lift * shank / h } : q), t += 33, w, h), side = poseSide(p), y = p.landmarks[P[side + '_HEEL']].y * h, v = hb.update(p, side, t); out.push((hb.base ? ((hb.base.y - y) / hb.base.shank).toFixed(2) : '-') + (v === null ? 'x' : '')); };
for (let i = 0; i < 40; i++) step(0, 0); for (let i = 0; i <= 60; i++) { const k = i / 60, d = Math.sin(Math.PI * k); step(d, Math.abs(k - 0.3) < 0.01 ? 0.9 : 0.3 * d); }
console.log(out.slice(40).join(' '));
