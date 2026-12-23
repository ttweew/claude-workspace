import { labelled, auc, q } from './lib.mjs';
const all = await labelled();
for (const set of ['EC3D', 'Zenodo', 'ALEX', null]) {
    const g = all.filter(x => !set || x.set === set), y = g.filter(x => x.deep), n = g.filter(x => !x.deep);
    console.log(set || '合計', y.length, n.length, 'AUC 膝蓋', auc(y.map(x => -x.min), n.map(x => -x.min)).toFixed(3), '大腿', auc(y.map(x => x.thigh), n.map(x => x.thigh)).toFixed(3),
        '夠深', [.05, .25, .5, .75].map(p => Math.round(q(y.map(x => x.thigh), p))).join('/'), '太淺', [.25, .5, .75, .95].map(p => Math.round(q(n.map(x => x.thigh), p))).join('/'));
    console.log('   膝蓋', [65, 70, 75, 80, 90].map(L => L + '°:' + y.filter(x => x.min <= L).length + '/' + n.filter(x => x.min <= L).length).join('  '));
    console.log('   大腿', [-12, -10, -8, -7, -6, -5, -4, -3, 0].map(L => L + '°:' + y.filter(x => x.thigh >= L).length + '/' + n.filter(x => x.thigh >= L).length).join('  '));
}
const J = (f) => { const y = all.filter(x => x.deep), n = all.filter(x => !x.deep); return ['EC3D', 'Zenodo', 'ALEX'].map(s => { const a = y.filter(x => x.set === s), b = n.filter(x => x.set === s); return (a.filter(f).length / a.length - b.filter(f).length / b.length).toFixed(2); }).join(' ') + ' 平均 ' + (['EC3D', 'Zenodo', 'ALEX'].reduce((t, s) => { const a = y.filter(x => x.set === s), b = n.filter(x => x.set === s); return t + a.filter(f).length / a.length - b.filter(f).length / b.length; }, 0) / 3).toFixed(3); };
for (const L of [-12, -10, -9, -8, -7, -6, -5, -4, -3]) console.log('大腿 ≥', L, J(x => x.thigh >= L), '| 或膝蓋 ≤70', J(x => x.thigh >= L || x.min <= 70), '| 而且膝蓋 ≤90', J(x => x.thigh >= L && x.min <= 90));
for (const L of [65, 70, 75, 80, 90]) console.log('膝蓋 ≤', L, J(x => x.min <= L));
