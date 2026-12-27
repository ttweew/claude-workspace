// 體檢第 3 項：前 6 下（不夠時到 8 下），每邊至少看到幾下才比。node lead_six.mjs <檔…>
import { readFileSync } from 'node:fs';
const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; }, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const old = r => (r.lead === 'LEFT' ? 1 : r.lead === 'RIGHT' ? -1 : 0);
const rule = m => r => { const v = med(r.deep.map(q => q.kneeY + (q.view === 'front' ? q.ankY * q.back : q.ankX * q.facing))); return Number.isFinite(v) && Math.abs(v) >= m ? Math.sign(v) : 0; };
for (const file of process.argv.slice(2)) { const sets = JSON.parse(readFileSync(file)).filter(s => s.reps.length >= 6);
    for (const [name, f] of [['現在', old], ['新 0', rule(0)], ['新 0.05', rule(0.05)], ['新 0.1', rule(0.1)]]) for (const min of [3, 2]) for (const max of [6, 8]) {
        let ok = 0; const ratio = [];
        for (const s of sets) for (let n = 6; n <= max; n++) { const reps = s.reps.slice(0, n), d = x => reps.filter(r => f(r) === x && r.drop > 0).map(r => r.drop), l = d(1), r = d(-1); if (l.length >= min && r.length >= min) { ok++; ratio.push(Math.round(Math.min(mean(l), mean(r)) / Math.max(mean(l), mean(r)) * 100)); break; } }
        ratio.sort((a, b) => a - b); console.log(file.split('/').pop(), name.padEnd(7), '每邊至少', min, '最多做', max, '：看得出來', ok + '／' + sets.length, '最小', ratio.slice(0, 4).join(' '), '不到 80 的', ratio.filter(v => v < 80).length);
    } }
