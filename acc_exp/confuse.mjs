// 真人的列：每次留一個人不訓練，AI 和規則各把哪一種猜成哪一種（只算真人，火柴人只拿來訓練）
import { readFile } from 'node:fs/promises';
const R = process.env.REPO || '/home/user/claude-workspace';
const { readRowsTable } = await import(R + '/tools/real-mix.mjs');
const { trainModel, predictModel } = await import(R + '/js/analysis/forest.js');
const { rulePrediction } = await import(R + '/tools/evaluate.mjs');
const { syntheticSubject } = await import(R + '/tests/synthetic-sets.mjs');
const { buildDataset } = await import(R + '/tools/dataset.mjs');
const w = process.argv[2];
const real = [];
for (const f of ['mendeley-rows', 'mmfit-rows']) real.push(...readRowsTable(await readFile(R + '/tools/data/' + f + '.json', 'utf8')));
const mine = real.filter(r => r.workout === w);
const syn = [];
for (const id of 'ABCDEFGH') syn.push(...(await buildDataset(await syntheticSubject(id))).rows.filter(r => r.workout === w));
const table = {}, rules = {};
const add = (t, a, b) => { (t[a] = t[a] || {})[b] = (t[a][b] || 0) + 1; };
for (const s of [...new Set(mine.map(r => r.subject))]) {
    const model = trainModel(w, syn.concat(mine.filter(r => r.subject !== s)));
    for (const r of mine.filter(r => r.subject === s)) { add(table, r.condition, predictModel(model, r.features).label); add(rules, r.condition, rulePrediction(r)); }
}
const n = t => Object.values(t).reduce((s, x) => s + Object.values(x).reduce((a, b) => a + b, 0), 0), hit = t => Object.entries(t).reduce((s, [k, x]) => s + (x[k] || 0), 0);
console.log(w, 'AI', hit(table), n(table), JSON.stringify(table)); console.log(w, '規則', hit(rules), n(rules), JSON.stringify(rules));
