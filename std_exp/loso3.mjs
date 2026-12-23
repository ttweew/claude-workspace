// 沒看過的人的 AI 評分（Mendeley 側面拍的深蹲，每次留一位）：node loso3.mjs <專案>；大腿的深度要從錄製檔算，資料表沒有
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [, , W] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { trainModel, predictModel } = await imp('js/analysis/forest.js'), { readRowsTable } = await imp('tools/real-mix.mjs'), { buildDataset } = await imp('tools/dataset.mjs'), { syntheticSubject } = await imp('tests/synthetic-sets.mjs');
const { repScore } = await imp('js/analysis/ai-judge.js'), { itemFeatures } = await imp('js/analysis/features.js'), { collect } = await imp('tools/mendeley.mjs');
const tab = f => readRowsTable(readFileSync(join(W, 'tools/data', f), 'utf8')), rows = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows.concat(tab('mendeley-rows.json')).filter(r => r.workout === 'squat');
const { videos } = await collect(S + '/datasets/mendeley/rec'), list = videos.filter(v => v.exercise === 'squat' && v.camera === 'side' && v.sides.A), out = [];
for (const s of new Set(list.map(v => v.subject))) { const m = trainModel('squat', rows.filter(r => r.subject !== s));
    for (const v of list.filter(x => x.subject === s)) for (const it of v.sides.A.items) { if (it.front) continue; const p = predictModel(m, itemFeatures('squat', it)).probs[0]; out.push({ q: v.quality, depth: it.depth, score: repScore('squat', it, { good: p }) }); } }
const med = a => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a[Math.floor((a.length - 1) / 2)]; };
for (const q of ['good', 'bad']) { const l = out.filter(o => o.q === q); console.log(q, l.length, '中位數', med(l.map(o => o.score)), ['good', 'close', 'shallow'].map(d => d + ' ' + l.filter(o => o.depth === d).length + ' 下 ' + med(l.filter(o => o.depth === d).map(o => o.score))).join('、')); }
