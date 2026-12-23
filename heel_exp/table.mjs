import { readFileSync } from 'node:fs'; import { med } from './match.mjs';
const all = [0, 1, 2, 3].flatMap(p => JSON.parse(readFileSync(`var_${p}.json`))), V = ['A', 'B', 'C', 'D', 'E'];
const UP = new Set(['s19_bad_side 4', ...[3, 4, 5, 6, 7, 8, 9, 11].map(n => 's24_bad_side ' + n)]), UNSURE = new Set(['s20_good_side 9', 's21_bad_side 5', 's22_bad_side 8', 's22_bad_side 11', 's24_good_side 6', 's23_bad_side 2', 's23_good_side 2']);
const id = r => r.clip.replace('subject_0', 's').replace('_squat', '') + ' ' + r.n;
const rows = all.filter(r => r.errors.includes('heel')).map(r => { const hot = r.rows.filter(x => x.up > 0.14); return { id: id(r), g: UP.has(id(r)) ? '離地' : UNSURE.has(id(r)) ? '？' : '平的', n: hot.length, s: V.map(v => med(hot.map(x => x[v][0]))), l: V.map(v => med(hot.map(x => x[v][2]))), sd: Math.min(...hot.map(x => x.B[4])) }; }).sort((a, b) => a.g.localeCompare(b.g) || b.s[1] - a.s[1]);
console.log('哪一下'.padEnd(16), '看起來  A     B     C     D     E    紋理'); for (const r of rows) console.log(r.id.padEnd(18), r.g, r.s.map(x => x.toFixed(2)).join('  '), ' ', r.sd);
for (const [i, v] of V.entries()) { const f = rows.filter(r => r.g === '平的').map(r => r.s[i]).sort((a, b) => a - b), u = rows.filter(r => r.g === '離地').map(r => r.s[i]).sort((a, b) => a - b); console.log(v, '平的最低幾個', f.slice(0, 5).join(' '), '| 離地最高幾個', u.slice(-4).join(' ')); }
