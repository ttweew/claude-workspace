// Mendeley：每個人每一種做法，三支手機各數幾下（新的／網站現在）、影片幾秒
import { load } from './lib.mjs'; import { run } from './online.mjs';
const S = process.argv[2], SIDE = process.argv[3]; const men = [...load('men_0.json'), ...load('men_1.json')].filter(d => d.side === SIDE), by = new Map();
for (const d of men) { const m = /^(subject_\d+)_push_up_(good|bad)_(\w+)$/.exec(d.name); const k = `${m[1].slice(8)} ${m[2]}`; if (!by.has(k)) by.set(k, {}); const seen = d.pts.filter(Boolean).length / d.pts.length; by.get(k)[m[3]] = `${run(d, { hands: 1 }).length}/${d.reps.length}(${Math.round(d.t.at(-1) / 1000)}s${seen < .9 ? ' 人' + Math.round(seen * 100) + '%' : ''})`; }
console.log(SIDE, '每格：新的／現在（秒）  正面 | 斜側面 | 側面'); for (const [k, v] of [...by].sort()) console.log(k.padEnd(8), (v.front || '-').padEnd(16), (v.diagonal || '-').padEnd(16), v.side || '-');
