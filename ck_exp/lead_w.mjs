// 權重、「不知道」的門檻各試幾種；再看左右比一比會不會冤枉人（MM-Fit 沒有哪一邊比較弱的標註，當作一般人）
import { readFileSync } from 'node:fs';
const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; }, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const isFront = r => r.deep.filter(q => q.view === 'front').length * 2 > r.deep.length;
const old = r => (r.lead === 'LEFT' ? 1 : r.lead === 'RIGHT' ? -1 : 0);
const rule = (w, m) => r => { const v = med(r.deep.map(q => w * q.kneeY + (q.view === 'front' ? q.ankY * q.back : q.ankX * q.facing))); return Number.isFinite(v) && Math.abs(v) >= m ? Math.sign(v) : 0; };
for (const file of process.argv.slice(2)) {
    const sets = JSON.parse(readFileSync(file)).filter(s => s.reps.length >= 4);
    for (const [name, f] of [['現在', old], ...[1, 2, 3].flatMap(w => [0, 0.15, 0.3].map(m => ['權重 ' + w + ' 門檻 ' + m, rule(w, m)]))]) {
        const c = { 正面: [0, 0, 0], 側面: [0, 0, 0] }, ratio = { 正面: [], 側面: [] }; let six = 0;
        for (const s of sets) {
            const seq = s.reps.map(f), ok = [1, -1].map(k => seq.filter((v, i) => v && v === (i % 2 ? -k : k)).length), k = ok[0] >= ok[1] ? 1 : -1, where = s.reps.filter(isFront).length * 2 > s.reps.length ? '正面' : '側面';
            seq.forEach((v, i) => c[where][!v ? 2 : v === (i % 2 ? -k : k) ? 0 : 1]++);
            const n = x => seq.slice(0, 6).filter(v => v === x).length; if (n(1) >= 3 && n(-1) >= 3) six++;
            const d = x => s.reps.filter((r, i) => seq[i] === x && r.drop > 0).map(r => r.drop), [l, r] = [d(1), d(-1)];
            if (l.length >= 3 && r.length >= 3) ratio[where].push(Math.round(Math.min(mean(l), mean(r)) / Math.max(mean(l), mean(r)) * 100));
        }
        const show = g => { const [a, b, n] = c[g], x = ratio[g].sort((p, q) => p - q); return g + ' 對 ' + (a / (a + b + n) * 100).toFixed(1) + ' 錯 ' + (b / (a + b + n) * 100).toFixed(1) + ' 不知道 ' + (n / (a + b + n) * 100).toFixed(1) + '；比得出來 ' + x.length + ' 組，最小 ' + x.slice(0, 3).join(' ') + '，不到 80 的 ' + x.filter(v => v < 80).length; };
        console.log(file.split('/').pop(), name.padEnd(12, '　'), show('正面'), '｜', show('側面'), '｜前 6 下夠', six + '／' + sets.length);
    }
}
