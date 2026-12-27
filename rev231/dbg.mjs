const { sameReps } = await import(process.argv[2] + '/js/data/expert-report.js');
let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const gauss = (m, d) => m + d * Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
let shown = 0, off = 0, all3 = 0;
for (let t = 0; t < 2000; t++) {
    let now = 3; const ends = [];
    for (let i = 0; i < 10; i++) { now += Math.max(1.5, gauss(3, 0.3)); ends.push(now); }
    const list = ['T1', 'T2', 'T3'].map((rater, k) => ({ rater, marks: ends.flatMap((e, i) => (rnd() < 0.03 ? [] : [{ t: e + Math.max(0.1, gauss(0.4 + k * 0.25, 0.25)), label: 'good', i }])) }));
    const r = sameReps(list);
    if (list.every(l => l.marks.length < 10)) all3++;
    if (r.length !== 10) { off++; if (shown++ < 4) console.log(list.map(l => l.rater + ' 漏 ' + [...Array(10).keys()].filter(i => !l.marks.some(m => m.i === i)).map(i => i + 1).join(',')).join('；'), '→', r.length, r.map(x => Object.keys(x.says).length).join('')); }
}
console.log('不是 10 的', off, '三位都有漏的', all3, '（共 2000）');
