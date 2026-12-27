import { readFileSync } from 'node:fs';
const all = JSON.parse(readFileSync(process.argv[2])), by = {};
for (const s of all.sort((a, b) => a.who.localeCompare(b.who) || a.start - b.start)) (by[s.who] ||= []).push(s);
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, sd = l => Math.sqrt(l.reduce((a, b) => a + (b - mean(l)) ** 2, 0) / (l.length - 1));
for (const lean of [20, 28, 35]) {
    const deg = h => Math.asin(Math.max(-1, Math.min(1, 2 * h - Math.cos(lean * Math.PI / 180)))) * 180 / Math.PI;
    const people = Object.entries(by).filter(([, v]) => v.length >= 3).map(([who, v]) => ({ who, sets: v.map(s => s.ratios.map(deg)) }));
    const m = p => p.sets.map(mean), above = p => p.sets.map(l => mean(l.map(x => Math.max(0, x)))), share = p => p.sets.map(l => l.filter(x => x <= 5).length / l.length);
    const change = f => people.map(p => { const x = f(p); return x[2] - x[0]; });
    console.log('小腿傾 ' + lean + '°', people.length + ' 人', '第 1 組平均離水平', mean(people.map(p => m(p)[0])).toFixed(1), '人和人差', sd(people.map(p => m(p)[0])).toFixed(1), '｜一組裡每一下差', mean(people.flatMap(p => p.sets.map(sd))).toFixed(1),
        '｜第 3 組－第 1 組：平均', mean(change(m)).toFixed(1), '差', sd(change(m)).toFixed(1), '｜「還差幾度」變化 平均', mean(change(above)).toFixed(1), '差', sd(change(above)).toFixed(1), '｜「做對的比例」變化 平均', (mean(change(share)) * 100).toFixed(0) + '%', '差', (sd(change(share)) * 100).toFixed(0) + '%');
    if (lean === 28) for (const p of people) console.log(' ', p.who, m(p).map(x => x.toFixed(1)).join(' → '), '還差', above(p).map(x => x.toFixed(1)).join(' → '), '做對', share(p).map(x => Math.round(x * 100)).join(' → '));
}
