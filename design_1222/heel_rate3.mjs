// 腳跟離地在不同的每秒格數下抓不抓得到（用測試的那 6 下）：node heel_rate.mjs <網站資料夾>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const root = process.argv[2], imp = p => import(pathToFileURL(path.join(root, p)).href);
const { demoLandmarks } = await imp('tests/helpers.mjs'), { SkeletonPipeline } = await imp('js/skeleton/pipeline.js').catch(e => ({})), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const heel = (lm, a) => lm.map((p, k) => (k === 29 || k === 30 ? { ...p, y: p.y - 0.045 * a } : k === 27 || k === 28 ? { ...p, y: p.y - 0.03 * a } : p));
const stand = n => Array.from({ length: n }, () => demoLandmarks('squat', 0));
const down = (d, edit = x => x) => [...Array.from({ length: 25 }, (_, i) => edit(demoLandmarks('squat', d * i / 24), i / 24)), ...Array.from({ length: 14 }, () => edit(demoLandmarks('squat', d), 1)), ...Array.from({ length: 25 }, (_, i) => edit(demoLandmarks('squat', d * (1 - i / 24)), 1 - i / 24)), ...stand(12)];
const all = [...stand(100), ...down(1), ...down(1), ...down(0.8), ...down(1), ...down(1, heel), ...down(0.8, heel), ...stand(30)];
const mod = await imp('js/skeleton/pipeline.js'); const Pipe = Object.values(mod).find(v => typeof v === 'function' && /class/.test(String(v).slice(0, 6)));
for (const every of [1, 1.15, 1.3, 1.45, 1.6, 1.8, 2, 2.2, 2.5, 3, 4]) {
    const pipe = new Pipe(), tr = new WorkoutTracker('squat'); let n = 0;
    for (let i = 0; i < all.length; i += every) { const k = Math.floor(i), t = 1000 + i * 1000 / 30; tr.update(pipe.process(all[k].map(p => ({ ...p })), t, 640, 480), t); n++; }
    console.log('每秒 ' + (30 / every).toFixed(0) + ' 格：', tr.items.map(r => r.min.toFixed(0) + ':' + r.depth + ':' + (r.errors || []).join('+')).join(' | '));
}
