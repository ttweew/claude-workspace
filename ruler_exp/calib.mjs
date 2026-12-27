// AI 說的把握準不準：一次留一個人（公開資料的真人），照網站的算法（沒量到的錯不算票）
//   印：每一段把握真的猜對幾成、判成做對而且有 7 成以上把握的真的做對幾成、5～7 成的；原本做對的（資料標的）另外算
import { readFile } from 'node:fs/promises';
const [W] = process.argv.slice(2), m = p => import(W + '/' + p);
const { trainModel, predictModel } = await m('js/analysis/forest.js'), { readRowsTable } = await m('tools/real-mix.mjs'), { cartoonRows } = await m('tools/train.mjs');
const real = []; for (const f of ['mendeley', 'mmfit']) real.push(...readRowsTable(await readFile(W + '/tools/data/' + f + '-rows.json', 'utf8')));
const syn = await cartoonRows([...'ABCDEFGH']), pct = (a, b) => (b ? a + '／' + b + '（' + (a / b * 100).toFixed(0) + '%）' : '—');
for (const w of ['squat', 'pushup', 'lunge']) {
    const rs = real.filter(r => r.workout === w), base = syn.filter(r => r.workout === w), out = [];
    for (const p of new Set(rs.map(r => r.subject))) {
        const mo = trainModel(w, [...base, ...rs.filter(r => r.subject !== p)]);
        for (const r of rs.filter(r => r.subject === p)) {
            const { probs } = predictModel(mo, r.features), v = probs.map((x, i) => (i === 0 || typeof r.features[mo.classes[i]] === 'number' ? x : 0)), all = v.reduce((a, b) => a + b, 0) || 1, top = v.indexOf(Math.max(...v));
            out.push({ r, sure: v[top] / all, good: v[0] / all, ok: mo.classes[top] === r.condition });
        }
    }
    const bin = (lo, hi) => { const x = out.filter(o => o.sure >= lo && o.sure < hi); return pct(x.filter(o => o.ok).length, x.length); };
    const gap = out.reduce((n, o) => n + o.sure, 0) / out.length - out.filter(o => o.ok).length / out.length;
    let ece = 0; for (let i = 0; i < 10; i++) { const x = out.filter(o => Math.min(9, Math.floor(o.sure * 10)) === i); if (x.length) ece += Math.abs(x.reduce((n, o) => n + o.sure, 0) - x.filter(o => o.ok).length); }
    const sure = out.filter(o => o.good >= 0.7), mid = out.filter(o => o.good >= 0.5 && o.good < 0.7), orig = out.filter(o => !o.r.file.includes('+'));
    console.log(w + '（' + out.length + ' 下）：九成以上 ' + bin(0.9, 1.01) + '、八成多 ' + bin(0.8, 0.9) + '、七成多 ' + bin(0.7, 0.8) + '、六成多 ' + bin(0.6, 0.7) + '、五成多 ' + bin(0.5, 0.6) + '；平均差 ' + (ece / out.length * 100).toFixed(1) + '%');
    console.log('   做對的把握 7 成以上，真的做對 ' + pct(sure.filter(o => o.r.condition === 'good').length, sure.length) + '；5～7 成 ' + pct(mid.filter(o => o.r.condition === 'good').length, mid.length) + '；資料標做對的，說做對 ' + pct(orig.filter(o => o.ok).length, orig.length));
    for (const [name, key] of [['Mendeley', 's'], ['MM-Fit', 'm']]) { const x = orig.filter(o => o.r.subject.startsWith(key)); if (x.length) console.log('   ' + name + ' 資料標做對的，說做對 ' + pct(x.filter(o => o.ok).length, x.length)); }
}
