import { readFileSync } from 'node:fs'; const men = JSON.parse(readFileSync(process.argv[2] + '/men_0.json', 'utf8')), by = new Map();
for (const d of men.filter(x => x.side === 'A')) { const m = /^subject_(\d+)_push_up_(good|bad)_(\w+)$/.exec(d.name), k = `${m[1]} ${m[2]}`; if (!by.has(k)) by.set(k, {}); by.get(k)[m[3]] = d; }
const f = d => (d ? `${d.reps.length}(只${d.reps.filter(r => r.f).length}) ${d.sec.toFixed(0)}s 人${Math.round(d.seen * 100)}%` : '-').padEnd(24);
for (const [k, v] of [...by].sort()) console.log(k.padEnd(9), '正', f(v.front), '斜', f(v.diagonal), '側', f(v.side));
