import fs from 'node:fs';
const D = { squat: 0.35, lunge: 0.35, pushup: 0.25 }, rows = process.argv.slice(2).flatMap(f => fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse)).filter(r => r.fps === 30), n = a => a.filter(Boolean).length;
for (const [name, key] of [['舊', 'd'], ['新', 'c']]) {
    const hit = r => r[key].map(v => v !== null && v < D[r.w]), good = w => rows.filter(r => r.set === 'mendeley' && r.w === w && /_good_/.test(r.f));
    const line = ['squat', 'pushup'].map(w => w + ' 做對 ' + good(w).reduce((s, r) => s + r[key].length, 0) + ' 下裡 ' + good(w).reduce((s, r) => s + n(hit(r)), 0)).join('、');
    const coach = rows.filter(r => n(hit(r)) >= 2 && n(hit(r)) >= 0.3 * hit(r).length);
    console.log(name + '：' + line + '；教練會提到 ' + coach.length + '／' + rows.length + ' 組：' + coach.map(r => r.f.replace(/subject_|\.json/g, '').slice(0, 26) + ' ' + n(hit(r)) + '/' + r[key].length).join('，'));
}
