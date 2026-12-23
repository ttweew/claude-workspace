// 照順序一對一（同一份資料、同樣的下數）
import { readFileSync } from 'node:fs';
const D = process.argv[2], set = process.argv[3], label = process.argv[4], show = Number(process.argv[5] || 20);
const L = p => JSON.parse(readFileSync(p, 'utf8')); const a = L(`${D}/sc_host_${set}.json`), b = L(`${D}/sc_std_${set}.json`);
if (a.length !== b.length) throw new Error('下數不一樣');
let n = 0, before = 0, after = 0, all = 0; const names = {}; const leans = [];
b.forEach((r, i) => { const o = a[i]; if (o.who !== r.who || o.workout !== r.workout || o.n !== r.n) throw new Error('對不起來 ' + i);
    if (r.workout !== 'squat' || (label && r.label !== label)) return; all++;
    const g = x => x.ai === 'good'; before += g(o); after += g(r); if (g(o) === g(r)) return; n++;
    const f = Object.fromEntries(Object.entries(r.features || {}).map(([q, v]) => [q, typeof v === 'number' ? Math.round(v * 10) / 10 : v]));
    const k = (o.ai ?? 'null') + '→' + (r.ai ?? 'null'); names[k] = (names[k] || 0) + 1; if (/lean/.test(k)) leans.push([k, f.lean]);
    if (n <= show) console.log(set, r.who, r.model, r.label, r.view, 'min', Math.round(r.min), k, 'p', (o.good ?? 0).toFixed(2), '→', (r.good ?? 0).toFixed(2), JSON.stringify(f), JSON.stringify(r.errors)); });
console.log(set, label ?? '', '全部', all, '以前判做對', before, '現在', after, '翻', n, JSON.stringify(names));
console.log('  前傾翻的角度', leans.sort((x, y) => x[1] - y[1]).map(x => x[0] + ':' + x[1]).join(' '));
