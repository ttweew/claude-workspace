// AI 分數：改之前（host）和改之後（std），照「資料 × 標籤 × 模型」分開看
import { readFileSync } from 'node:fs';
const D = process.argv[2]; const med = a => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; };
const key = r => [r.set, r.workout, r.model, r.label].join(' | ');
const load = p => { const m = new Map(); for (const r of JSON.parse(readFileSync(p, 'utf8'))) { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
for (const d of ['ec3d', 'zenodo', 'alex', 'mendeley']) {
    const a = load(`${D}/sc_host_${d}.json`), b = load(`${D}/sc_std_${d}.json`);
    for (const [k, y] of b) {
        const x = a.get(k) || []; if (!/squat/.test(k) && x.length === y.length) { const s = q => med(q.map(r => r.score)); if (Math.abs(s(x) - s(y)) <= 1) continue; }
        const show = q => q.length + ' 下 分 ' + med(q.map(r => r.score)) + ' 把握 ' + (med(q.map(r => r.p ?? r.good ?? NaN)) ?? '-') + ' 判做對 ' + q.filter(r => r.kind === 'good' || r.ai === 'good' || r.j === 'good').length;
        console.log(k, '\n    以前', show(x), '\n    現在', show(y));
    }
}
console.log(Object.keys(JSON.parse(readFileSync(`${D}/sc_std_ec3d.json`, 'utf8'))[0]).join(','));
