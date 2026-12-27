// 選棒式時，別的東西計到幾秒。node hold_any.mjs <專案> <資料夾> <名字裡有> <A|B> [第幾份/共幾份]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A', PART = '0/1'] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href), [k, n] = PART.split('/').map(Number);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const out = {}; let mins = 0;
for (const f of (await readdir(REC)).filter(f => new RegExp(KEY).test(f) && f.endsWith('_' + SIDE + '.json')).sort().filter((_, i) => i % n === k)) {
    const p = parseRecording(await readFile(join(REC, f), 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker('plank'); pipe.nearByFacing = SIDE === 'B';
    for (const g of p.frames) tr.update(pipe.process(g.raw, g.t, m.videoWidth, m.videoHeight), g.t);
    if (tr.counter.current) tr.interrupt();
    mins += p.frames.at(-1).t / 60000; const s = tr.items.reduce((a, h) => a + h.seconds, 0); if (s > 0) out[f] = +s.toFixed(1);
}
console.log(JSON.stringify({ mins: +mins.toFixed(1), total: +Object.values(out).reduce((a, b) => a + b, 0).toFixed(1), out }));
