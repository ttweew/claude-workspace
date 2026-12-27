import { readFileSync } from 'node:fs';
const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; }, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const isFront = r => r.deep.filter(q => q.view === 'front').length * 2 > r.deep.length;
const RULES = {
    '網站現在': r => (r.lead === 'LEFT' ? 1 : r.lead === 'RIGHT' ? -1 : 0),
    '膝蓋': r => med(r.deep.map(q => q.kneeY)),
    '膝蓋＋腳踝高低（正面）／前後（側面）': r => med(r.deep.map(q => q.kneeY + (q.view === 'front' ? q.ankY * q.back : q.ankX * q.facing))),
    '膝蓋＋腳踝高低＋前後': r => med(r.deep.map(q => q.kneeY + q.ankY * q.back * (q.view === 'front' ? 1 : 0.0) + (q.facing ? q.ankX * q.facing : 0))),
    '膝蓋＋腳踝高低（都看）': r => med(r.deep.map(q => q.kneeY + q.ankY * q.back)),
    '2 膝蓋＋腳踝高低／前後': r => med(r.deep.map(q => 2 * q.kneeY + (q.view === 'front' ? q.ankY * q.back : q.ankX * q.facing))),
    '膝蓋＋腳踝，減站直時': r => med(r.deep.map(q => q.kneeY + (q.view === 'front' ? q.ankY * q.back : q.ankX * q.facing))) - med(r.stand.map(q => q.kneeY + (q.view === 'front' ? q.ankY * q.back : q.ankX * q.facing)))
};
const M = +(process.env.M || 0);
for (const file of process.argv.slice(2)) {
    const sets = JSON.parse(readFileSync(file)).filter(s => s.reps.length >= 4);
    for (const [name, rule] of Object.entries(RULES)) {
        const c = { 正面: [0, 0, 0], 側面: [0, 0, 0] }; let six = 0, six2 = 0;
        for (const s of sets) {
            const seq = s.reps.map(r => { const v = rule(r); return Number.isFinite(v) && Math.abs(v) > M ? Math.sign(v) : 0; });
            const ok = [1, -1].map(k => seq.filter((v, i) => v && v === (i % 2 ? -k : k)).length), k = ok[0] >= ok[1] ? 1 : -1, where = s.reps.filter(isFront).length * 2 > s.reps.length ? '正面' : '側面';
            seq.forEach((v, i) => c[where][!v ? 2 : v === (i % 2 ? -k : k) ? 0 : 1]++);
            const n = x => seq.slice(0, 6).filter(v => v === x).length; if (n(1) >= 3 && n(-1) >= 3) six++; if (n(1) >= 2 && n(-1) >= 2) six2++;
        }
        console.log(file.split('/').pop(), name.padEnd(20, '　'), Object.entries(c).map(([g, [a, b, n]]) => g + ' 對 ' + (a / (a + b + n) * 100).toFixed(1) + '% 錯 ' + (b / (a + b + n) * 100).toFixed(1) + '% 不知道 ' + (n / (a + b + n) * 100).toFixed(1) + '%').join('｜'), '｜前 6 下左右各 3 下', six + '／' + sets.length, '各 2 下', six2);
    }
}
