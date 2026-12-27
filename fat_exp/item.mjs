import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, NAME, WORK] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const p = parseRecording(await readFile(join(REC, NAME), 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(WORK);
for (const fr of p.frames) tr.update(pipe.process(fr.raw, fr.t, m.videoWidth, m.videoHeight), fr.t);
const show = r => JSON.stringify(r, (k, v) => (Array.isArray(v) && v.length > 6 ? '[' + v.length + ']' : typeof v === 'number' ? Math.round(v * 100) / 100 : v));
console.log(tr.items.length); for (const r of tr.items.slice(0, 2)) console.log(show(r));
