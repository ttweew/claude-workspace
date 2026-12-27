const { sameReps } = await import(process.argv[2] + '/js/data/expert-report.js');
let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const gauss = (m, d) => m + d * Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
let shown = 0, off = 0; const why = {};
for (let t = 0; t < 2000; t++) {
    let now = 3; const ends = [];
    for (let i = 0; i < 10; i++) { now += Math.max(1.5, gauss(3, 0.3)); ends.push(now); }
    const list = ['T1', 'T2', 'T3'].map((rater, k) => ({ rater, marks: ends.flatMap((e, i) => { if (rnd() < 0.03) return []; const at = e + Math.max(0.1, gauss(0.4 + k * 0.25, 0.25)); return rnd() < 0.03 ? [{ t: at, label: 'good', i }, { t: at + 0.5 + rnd() * 0.6, label: 'good', i, x: 1 }] : [{ t: at, label: 'good', i }]; }).sort((a, b) => a.t - b.t) }));
    const r = sameReps(list);
    if (r.length !== 10) { off++; const n = list.map(l => l.marks.length).join(','); why[r.length] = (why[r.length] || 0) + 1; if (shown++ < 7 && r.length === 11) console.log(r.slice(-3).map(x => x.t.toFixed(1) + ":" + Object.keys(x.says).join("+")).join("  "), "｜", list.map(l => l.rater + " " + l.marks.slice(-3).map(m => m.t.toFixed(1) + (m.x ? "多" : "")).join(" ")).join("；"), list.map(l => l.rater + ' 漏 ' + [...Array(10).keys()].filter(i => !l.marks.some(m => m.i === i)).map(i => i + 1).join(',') + ' 多 ' + l.marks.filter(m => m.x).map(m => m.i + 1)).join('；'), '→', r.length, r.map(x => Object.keys(x.says).length).join('')); }
}
console.log('不是 10 的', off, '（共 2000）', why);
