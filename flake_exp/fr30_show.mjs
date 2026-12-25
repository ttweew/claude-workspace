import fs from 'node:fs';
const D = { squat: 0.35, lunge: 0.35, pushup: 0.25 }, rows = process.argv.slice(2).flatMap(f => fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse));
const twice = a => a.some((x, i) => x && a[i + 1]);
for (const set of ['mendeley', 'mmfit']) for (const w of ['squat', 'lunge', 'pushup']) for (const fps of [30, 10]) {
    const r = rows.filter(x => x.set === set && x.w === w && x.fps === fps); if (!r.length) continue;
    const old = r.map(x => x.d.map(v => v < D[w])), now = r.map(x => x.c.map(v => v !== null && v < D[w])), n = a => a.flat().filter(Boolean).length;
    const both = r.reduce((s, x, i) => s + old[i].filter((v, j) => v && now[i][j]).length, 0);
    console.log(set.padEnd(9) + w.padEnd(7) + fps + ' 格：' + r.length + ' 組 ' + old.flat().length + ' 下｜太快：舊 ' + n(old) + '、新 ' + n(now) + '（兩個都說 ' + both + '）｜連續兩下（會講出來）的組：舊 ' + old.filter(twice).length + '、新 ' + now.filter(twice).length + '｜新的算不出來 ' + r.flatMap(x => x.c).filter(v => v === null).length);
}
const t = rows.filter(x => x.fps === 30).flatMap(x => x.d.map((v, i) => [v, x.c[i], x.w, x.f, i + 1])), off = t.filter(([a, b, w]) => (a < D[w]) !== (b !== null && b < D[w]));
console.log('每秒 30 格時判斷不一樣的 ' + off.length + ' 下（舊的 → 新的秒數）：' + off.slice(0, 40).map(([a, b, w]) => w[0] + ' ' + a + '→' + b).join('  '));
