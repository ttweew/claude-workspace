import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const [, , W, OUT] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { trainModel, predictModel } = await imp('js/analysis/forest.js'), { readRowsTable } = await imp('tools/real-mix.mjs'), { buildDataset } = await imp('tools/dataset.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs');
const tab = f => readRowsTable(readFileSync(join(W, 'tools/data', f), 'utf8')), all = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows.concat(tab('mendeley-rows.json'), tab('mmfit-rows.json')), out = [];
for (const w of ['squat', 'pushup', 'lunge']) { const rs = all.filter(r => r.workout === w); for (const x of new Set(rs.map(r => r.subject))) { if (/^[A-Z]$/.test(x)) continue; const m = trainModel(w, rs.filter(r => r.subject !== x)); for (const r of rs.filter(r => r.subject === x)) out.push({ w, s: r.subject, label: r.condition, classes: m.classes, probs: predictModel(m, r.features).probs }); } }
writeFileSync(OUT, JSON.stringify(out));
