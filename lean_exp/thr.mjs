import { readFileSync } from 'node:fs';
const R = [0, 1, 2].flatMap(k => JSON.parse(readFileSync(`mend_side_A_${k}.json`, 'utf8'))).filter(r => !r.front && !/^s005|^s023|^s026 bad/.test(r.f));
const g = R.filter(r => / good/.test(r.f)), b = R.filter(r => ['s010 bad', 's024 bad'].includes(r.f)); console.log('做對', g.length, '報前傾', g.filter(r => r.errors.includes('lean')).length, '｜s010+s024 做錯', b.length, '報', b.filter(r => r.errors.includes('lean')).length);
for (const t of [45, 48, 50, 52, 55, 60]) console.log(t, '做對', g.filter(r => r.lean > t).length, '做錯', b.filter(r => r.lean > t).length);
const by = {}; for (const r of g.filter(r => r.errors.includes('lean'))) (by[r.f] ||= []).push(r.lean); console.log(by);
