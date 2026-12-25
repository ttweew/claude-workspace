import fs from 'node:fs';
const rows = process.argv.slice(2).flatMap(f => fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse));
const q = (a, p) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; }, f2 = x => x.toFixed(2);
const fix = (d, gap, k) => Math.sqrt(Math.max(0, d * d - k * k * Math.max(0, gap * gap - 1 / 900)));
console.log('每一下「下去幾秒」和每秒 30 格差多少（中位數，十分之一～九）');
for (const fps of [15, 10, 8, 6]) { const r = rows.filter(x => x.fps === fps);
    const show = f => { const e = r.map(x => f(x) - x.d30); return (f2(q(e, 0.5)) + '（' + f2(q(e, 0.1)) + '～' + f2(q(e, 0.9)) + '）').padEnd(22); };
    console.log(fps + ' 格 ' + r.length + ' 下，間隔 ' + f2(q(r.map(x => x.gap), 0.5)) + '｜現在 ' + show(x => x.d) + '｜平方補 k=1.5 ' + show(x => fix(x.d, x.gap, 1.5)) + '｜k=2 ' + show(x => fix(x.d, x.gap, 2)) + '｜k=3 ' + show(x => fix(x.d, x.gap, 3)) + '｜中間那段 ' + (() => { const e = r.map(x => x.c - x.c30); return f2(q(e, 0.5)) + '（' + f2(q(e, 0.1)) + '～' + f2(q(e, 0.9)) + '）'; })()); }
console.log('依真的快慢分（每秒 10 格）');
for (const [a, b] of [[0, 0.5], [0.5, 0.7], [0.7, 1], [1, 9]]) { const r = rows.filter(x => x.fps === 10 && x.d30 >= a && x.d30 < b); if (!r.length) continue; const e = k => r.map(x => (k === null ? x.d : fix(x.d, x.gap, k)) - x.d30); console.log(a + '～' + b + ' 秒 ' + r.length + ' 下：現在差 ' + f2(q(e(null), 0.5)) + '，k=2 差 ' + f2(q(e(2), 0.5)) + '，k=3 差 ' + f2(q(e(3), 0.5))); }
const c = rows.filter(x => x.fps === 15); console.log('中間那段 對 現在的算法（30 格）：', [[0, 0.5], [0.5, 0.7], [0.7, 1], [1, 9]].map(([a, b]) => { const r = c.filter(x => x.d30 >= a && x.d30 < b); return a + '～' + b + ': ' + r.length + ' 下 ' + f2(q(r.map(x => x.c30 / x.d30), 0.5)); }).join('  '));
