import { readFileSync } from 'node:fs';
const R = process.argv.slice(2).flatMap(f => JSON.parse(readFileSync(f, 'utf8'))).filter(r => !r.front && r.top);
const by = {}; for (const r of R) (by[r.f] ||= []).push(r);
const med = a => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : NaN; }, f0 = x => (Number.isFinite(x) ? x.toFixed(0) : '-').padStart(4);
console.log('誰        下數 報前傾 | 前傾中位 最大 | 那一格：小腿 上身−小腿 | 最低膝 髖 | 最低那一格 前傾 小腿 差');
for (const k of Object.keys(by).sort((a, b) => a.split(' ')[1].localeCompare(b.split(' ')[1]) * -1 || a.localeCompare(b))) { const L = by[k]; const e = L.filter(r => r.errors.includes('lean')).length;
    console.log(k.padEnd(10), String(L.length).padStart(3), String(e).padStart(4), '|', f0(med(L.map(r => r.lean))), f0(Math.max(...L.map(r => r.lean ?? -99))), '|', f0(med(L.map(r => r.top[2]))), f0(med(L.map(r => r.top[3] - r.top[2]))), '|', f0(med(L.map(r => r.min))), f0(med(L.map(r => r.deep[5]))), '|', f0(med(L.map(r => r.deep[3]))), f0(med(L.map(r => r.deep[2]))), f0(med(L.map(r => r.deep[3] - r.deep[2])))); }
