// 做到最低停幾秒：node hold.mjs <專案> <person.mjs> <動作,動作> <秒,秒>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), P = await import(pathToFileURL(process.argv[3]).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
for (const w of process.argv[4].split(',')) for (const hold of process.argv[5].split(',').map(Number)) { let ok = 0, n = 0; const bad = [];
    for (const phone of ['地上', '桌上']) for (const d of [2.5, 4]) for (const yaw of [0, 30, 45, 60, 90, 315]) { n++;
        const r = await analyzeRecording(parseRecording(JSON.stringify(P.film(P.session(w, { d, yaw, n: 4, hold }), P.PHONES[phone], { workout: w, fps: 15 }))), 480, 640, { workout: w });
        const err = [...new Set(r.reps.flatMap(x => x.errors))].join(); if (r.reps.length === 4 && !err) ok++; else bad.push(`${phone}${d}m${yaw}°:${r.reps.length}${err && ' ' + err}`); }
    console.log(w, '停', hold, '秒', ok + '/' + n, bad.join(' ')); }
