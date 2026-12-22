// 每一格：5 下裡有幾下看得到姿勢（不是只數次數）：node posecells.mjs <專案> <動作>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, w] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs'), { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
const yaws = [0, 180, 15, 345, 30, 330, 45, 315]; console.log(w.padEnd(10), yaws.map(y => (y + '°').padStart(5)).join(''));
for (const phone of Object.keys(P.PHONES)) for (const d of [2, 3, 4]) { const row = []; for (const yaw of yaws) { const r = await analyzeRecording(parseRecording(JSON.stringify(P.film(P.session(w, { d, yaw, n: 3 }), P.PHONES[phone], { workout: w, fps: 15 }))), 480, 640, { workout: w }); row.push((r.reps.length === 3 ? '' : r.reps.length + '下') + r.reps.filter(x => !x.front).length); } console.log((phone + d + 'm').padEnd(8), row.map(x => String(x).padStart(5)).join('')); }
