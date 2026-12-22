// 沒看過的人（每次留一段）的分數：node loso.mjs <專案> <輸出 json>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const [, , W, OUT] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { trainModel, predictModel } = await imp('js/analysis/forest.js'), { readRowsTable } = await imp('tools/real-mix.mjs'), { withoutFeet } = await imp('tools/train.mjs'), { buildDataset } = await imp('tools/dataset.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs'), { repScore } = await imp('js/analysis/ai-judge.js');
const tab = f => readRowsTable(readFileSync(join(W, 'tools/data', f), 'utf8')), syn = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows;
const A = [...tab('mendeley-rows.json'), ...tab('mmfit-rows.json')], Y = tab('yolo-rows.json'), out = [];
for (const [fam, base, real] of [['A', syn, A], ['B', withoutFeet(syn), Y]]) for (const w of ['squat', 'pushup', 'lunge']) { const all = real.filter(r => r.workout === w), tr = base.concat(real).filter(r => r.workout === w);
    for (const x of new Set(all.map(r => r.subject))) { const m = trainModel(w, tr.filter(r => r.subject !== x)); for (const r of all.filter(r => r.subject === x)) { const p = predictModel(m, r.features).probs[0]; out.push({ fam, w, set: r.subject[0] === 's' ? 'Mendeley' : 'MM-Fit', c: r.condition, p, sim: r.features.similarity, min: r.features.min, score: repScore(w, { similarity: r.features.similarity, min: r.features.min }, { good: p }) }); } } }
writeFileSync(OUT, JSON.stringify(out)); console.log(out.length);
