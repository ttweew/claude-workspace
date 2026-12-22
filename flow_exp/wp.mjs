// 伏地挺身：每 0.5 秒印肩膀高度、為什麼不是「撐在地上」：node wp.mjs <專案> <手機> <距離> <方向> <停幾秒>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, phone, d, yaw, hold = 0, fps = 15] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs');
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { pressPoints } = await imp('js/analysis/press-count.js'), f = v => typeof v === 'number' ? v.toFixed(2) : String(v);
const rec = parseRecording(JSON.stringify(P.film(P.session('pushup', { d: +d, yaw: +yaw, n: 4, hold: +hold }), P.PHONES[phone], { workout: 'pushup', fps: +fps }))), pipe = new PosePipeline(), tr = new WorkoutTracker('pushup');
let next = 0; for (const fr of rec.frames) { const p = pipe.process(fr.raw, fr.t, rec.meta.videoWidth, rec.meta.videoHeight), o = tr.update(p, fr.t); if (o.done) console.log('   ●', tr.items.length, (fr.t / 1000).toFixed(1), o.done.front ? '只數' : '角度');
    if (fr.t >= next) { next = fr.t + 500; const q = p && pressPoints(p.landmarks, 480 / 640); console.log((fr.t / 1000).toFixed(1), p ? `${p.view.view} ${f(p.view.ratio)}` : '藏', q ? Object.entries(q).map(([k, v]) => k + ' ' + f(v)).join(' ') : '-'); } }
