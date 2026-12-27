// 每半秒：近側膝蓋、大腿離水平、網站覺得哪一側近、什麼方向。node knee2.mjs <專案> <檔案>
import { readFileSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, f] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href); const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
const p = parseRecording(readFileSync(f, 'utf8')), r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: p.meta.workout }); console.log(Object.keys(r).join(' ')); console.log('次數', r.reps?.length ?? r.count, JSON.stringify((r.reps || r.items || []).slice(0, 3)).slice(0, 500));
