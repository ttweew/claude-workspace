// 「太淺，沒有算」會不會亂說：真人的錄製檔照網站的算法重播，數 missed 有幾次。用法：missed.mjs <專案> <資料夾> <檔名的樣子> <動作> [休息]
import { readdir, readFile } from 'node:fs/promises';
const [root, dir, pattern, workout] = process.argv.slice(2);
const { parseRecording } = await import(root + '/js/data/replay-core.js');
const { PosePipeline } = await import(root + '/js/skeleton/pipeline.js');
const { WorkoutTracker } = await import(root + '/js/analysis/tracker.js');
const { seesOcclusion, keyOfFile } = await import(root + '/js/ai/models.js');
if (process.env.MS) globalThis.TRYMS = Number(process.env.MS); if (process.env.DEG) globalThis.TRYDEG = Number(process.env.DEG);
globalThis.LOG = !!process.env.LOG; if (process.env.SHARE) globalThis.SHARE = Number(process.env.SHARE);
let files = 0, reps = 0, missed = 0, sec = 0; const odd = [], mins = [];
for (const f of (await readdir(dir)).filter(f => new RegExp(pattern).test(f)).sort()) {
    const p = parseRecording(await readFile(dir + '/' + f, 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker(workout), hits = [];
    pipe.nearByFacing = !seesOcclusion(keyOfFile(p.meta.model));
    for (const fr of p.frames) { const r = t.update(pipe.process(fr.raw, fr.t, p.meta.videoWidth, p.meta.videoHeight), fr.t); if (r.count && r.count.missed) hits.push({ min: 0, ...r.count.missed }); }
    files++; reps += t.items.length; missed += hits.length; sec += (p.frames.at(-1).t - p.frames[0].t) / 1000; mins.push(...hits.map(h => h.min));
    if (hits.length) odd.push([f.replace('.json', ''), t.items.length, hits.map(h => Math.round(h.min) + '°@' + h.start.toFixed(0) + 's/' + (h.end - h.start).toFixed(1)).join(' ')]);
}
console.log(pattern, workout, files + ' 段、' + (sec / 60).toFixed(0) + ' 分鐘，數到 ' + reps + ' 下，「太淺沒算」' + missed + ' 次，在 ' + odd.length + ' 段裡');
if (process.env.SHOW) odd.slice(0, Number(process.env.SHOW)).forEach(o => console.log('   ', o.join(' | ').slice(0, 230)));
