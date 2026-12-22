// 每一下都用「沒看過這個人的模型」猜一次 → 票數、真的答案：node oof.mjs <專案> <資料表> <輸出 json>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const [, , W, ROWS, OUT] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { buildDataset } = await imp('tools/dataset.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs'), { readRowsTable } = await imp('tools/real-mix.mjs'), { trainModel, predictModel } = await imp('js/analysis/forest.js');
const src = []; for (const c of 'ABCDEFGH') src.push(...syntheticSubject(c));
const { rows } = await buildDataset(src), real = readRowsTable(readFileSync(ROWS, 'utf8')); rows.push(...real);
const out = [];
for (const w of ['squat', 'pushup', 'lunge', 'plank']) { const all = rows.filter(r => r.workout === w), who = [...new Set(all.map(r => r.subject))];
    for (const s of who) { const m = trainModel(w, all.filter(r => r.subject !== s)); for (const r of all.filter(r => r.subject === s)) { const p = predictModel(m, r.features); out.push({ w, s, label: r.condition, classes: m.classes, probs: p.probs, min: r.features.min, sim: r.features.similarity, rule: r.ruleErrors, made: r.made ?? null, src: r.source ?? r.file ?? null }); } }
    console.log(w, all.length, '下', who.length, '位'); }
writeFileSync(OUT, JSON.stringify(out));
