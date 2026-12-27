// 彩排「1 月真的做錯的人加進去再教一次」：拿 EC3D 的 4 位（真的有人做錯）當成 1 月的人，看要加重幾倍才有用、舊的會不會變差
// 用法：node weight.mjs <專案> <ec3d.json> [種子數]
import { readFile } from 'node:fs/promises';
const [W, EC, SEEDS = '5'] = process.argv.slice(2);
const m = p => import(W + '/' + p);
const { analyzeAll, subjectCodes } = await m('tools/ec3d.mjs'), { checkSequence } = await m('tools/ec3d-convert.mjs'), { oursRows } = await m('tools/ec3d-mix.mjs');
const { buildDataset } = await m('tools/dataset.mjs'), { readRowsTable } = await m('tools/real-mix.mjs'), { rulePrediction } = await m('tools/evaluate.mjs');
const { trainModel, predictModel } = await m('js/analysis/forest.js'), { syntheticSubject } = await m('tests/synthetic-sets.mjs');
const data = JSON.parse(await readFile(EC, 'utf8'));
const codes = subjectCodes(data.sequences.filter(s => checkSequence(s) === null));
const ec = oursRows((await analyzeAll(data.sequences, { codes })).results);
const syn = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows, fresh = (await buildDataset([...'IJK'].flatMap(s => syntheticSubject(s)))).rows;
const pub = [];
for (const f of ['mendeley', 'mmfit']) pub.push(...readRowsTable(await readFile(W + '/tools/data/' + f + '-rows.json', 'utf8')));
const of = (rows, w) => rows.filter(r => r.workout === w), people = rows => [...new Set(rows.map(r => r.subject))].sort();
const pct = (a, b) => (b ? (a / b * 100).toFixed(1) + '%' : '—');
console.log('EC3D 每一種幾下：', Object.entries(ec.reduce((o, r) => { const k = r.workout + ' ' + r.condition; o[k] = (o[k] || 0) + 1; return o; }, {})).map(e => e.join(' ')).join('、'), '；', people(ec).join(','));
const seeds = [...Array(+SEEDS).keys()].map(i => i + 1), t0 = Date.now();
const times = (rows, k) => Array.from({ length: k }, () => rows).flat();
for (const w of ['lunge', 'squat', 'plank']) {
    const base = [...of(syn, w), ...of(pub, w)], mine = of(ec, w), kinds = [...new Set(mine.map(r => r.condition))];
    console.log('\n== ' + w + '：現在的訓練資料 ' + base.length + ' 下，EC3D ' + mine.length + ' 下；規則 ' + pct(mine.filter(r => rulePrediction(r) === r.condition).length, mine.length));
    for (const k of [0, 1, 2, 3, 5, 10]) {
        const hit = {}, each = {};
        for (const p of people(mine)) for (const seed of seeds) {
            const model = trainModel(w, [...base, ...times(mine.filter(r => r.subject !== p), k)], { seed });
            for (const r of mine.filter(x => x.subject === p)) { const ok = predictModel(model, r.features).label === r.condition; hit[r.condition] = (hit[r.condition] || 0) + ok; each[p] = (each[p] || 0) + ok; }
        }
        const n = c => mine.filter(r => r.condition === c).length * seeds.length, all = Object.values(hit).reduce((a, b) => a + b, 0);
        // 沒看過的火柴人、以前沒看過的人（公開資料，一次留一個人，只練一次）
        const model = trainModel(w, [...base, ...times(mine, k)], { seed: 1 }), f = of(fresh, w), fOk = f.filter(r => predictModel(model, r.features).label === r.condition).length;
        let oOk = 0, oAll = 0; const oGood = { ok: 0, n: 0 };
        for (const p of people(of(pub, w))) {
            const mo = trainModel(w, [...base.filter(r => r.subject !== p), ...times(mine, k)], { seed: 1 });
            for (const r of of(pub, w).filter(x => x.subject === p)) { const ok = predictModel(mo, r.features).label === r.condition; oOk += ok; oAll++; if (r.condition === 'good') { oGood.ok += ok; oGood.n++; } }
        }
        console.log(`加重 ${String(k).padStart(2)} 倍：EC3D 沒看過的人 ${pct(all, mine.length * seeds.length)}（${kinds.map(c => c + ' ' + pct(hit[c], n(c))).join('、')}；${people(mine).map(p => p + ' ' + pct(each[p], mine.filter(r => r.subject === p).length * seeds.length)).join(' ')}）；以前沒看過的人 ${pct(oOk, oAll)}（做對 ${pct(oGood.ok, oGood.n)}）；火柴人 I J K ${pct(fOk, f.length)}　${((Date.now() - t0) / 1000).toFixed(0)} 秒`);
    }
}
