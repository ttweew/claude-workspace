// 每一下在第幾秒：node reps.mjs <專案> <檔案…>
import { readFileSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, ...files] = process.argv.slice(2), { parseRecording, analyzeRecording } = await import(pathToFileURL(join(W, 'js/data/replay-core.js')).href);
for (const f of files) { const p = parseRecording(readFileSync(f, 'utf8')), r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: p.meta.workout }); console.log(f.split('/').slice(-2).join('/').replace('subject_', 's'), r.reps.length + ' 下', r.reps.map(x => x.start.toFixed(1) + '–' + x.end.toFixed(1) + (x.front ? '正' : '')).join('  ')); }
