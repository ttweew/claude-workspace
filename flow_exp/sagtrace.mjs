// 一組伏地挺身：每一下的頭尾、報的錯、當時的肩髖踝直線和左右側：node sagtrace.mjs <專案> <rec json>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const [, , W, F] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
const rec = parseRecording(readFileSync(F, 'utf8')), r = await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout: 'pushup' });
for (const x of r.reps) console.log(x.n, (x.start / 1000).toFixed(1), (x.end / 1000).toFixed(1), x.front ? '只數' : '角度 ' + Math.round(x.min), x.errors.join());
