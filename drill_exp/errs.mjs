// 真人的伏地挺身：每一段幾下、塌腰幾下、太高幾下；選棒式時計到幾秒。node errs.mjs <專案> <資料夾> <名字裡有> <A|B> → JSON
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A', LOW = ''] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { KNEEL } = await imp('js/analysis/form.js');
if (LOW) KNEEL.low = +LOW;
const out = {};
for (const n of (await readdir(REC)).filter(n => new RegExp(KEY).test(n) && n.endsWith('_' + SIDE + '.json')).sort()) {
    const p = parseRecording(await readFile(join(REC, n), 'utf8')), m = p.meta, pipe = new PosePipeline(), push = new WorkoutTracker('pushup'), plank = new WorkoutTracker('plank');
    pipe.nearByFacing = SIDE === 'B'; if (LOW) KNEEL.lowYolo = +LOW;
    for (const f of p.frames) { const pose = pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight); push.update(pose, f.t); plank.update(pose, f.t); }
    plank.interrupt && plank.interrupt();
    out[n.replace(/_[AB]\.json$/, '')] = { reps: push.items.length, sag: push.items.map((r, i) => ((r.errors || []).includes('sag') ? i + 1 : 0)).filter(Boolean), pike: push.items.map((r, i) => ((r.errors || []).includes('pike') ? i + 1 : 0)).filter(Boolean), hold: +plank.items.reduce((a, h) => a + h.seconds, 0).toFixed(1), holdErr: plank.items.flatMap(h => h.errors || []) };
}
console.log(JSON.stringify(out));
