// 五份公開資料裡，側面看得到、有標對錯的每一下：真的是什麼、規則報了什麼、每種錯量到多少、AI 每一種幾成
// 考 Mendeley 的人時，AI 不看那個人（留一個人）；EC3D、ALEX 從來沒拿來訓練，用網站現在的模型
import { readFile, writeFile } from 'node:fs/promises';
const R = process.env.REPO || '/home/user/claude-workspace', S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad';
const imp = p => import(R + '/' + p);
const { analyzeExercise, EXERCISES } = await imp('tools/alexgym.mjs');
const { analyzeAll } = await imp('tools/ec3d.mjs');
const { collect } = await imp('tools/mendeley.mjs');
const { itemFeatures } = await imp('js/analysis/features.js');
const { predictModel, trainModel, modelClasses } = await imp('js/analysis/forest.js');
const M = await imp('js/analysis/ai-model.js');
const { readRowsTable } = await imp('tools/real-mix.mjs');
const { syntheticSubject } = await imp('tests/synthetic-sets.mjs');
const { buildDataset } = await imp('tools/dataset.mjs');
const MODELS = M.default || M.MODELS || M.AI_MODELS;
const shipped = w => (MODELS.models || MODELS)[w] || Object.values(MODELS.models || MODELS).find(m => m && m.workout === w);
const out = [];
const push = (set, person, w, truth, it, model) => {
    const f = itemFeatures(w, it), p = model ? predictModel(model, f) : null;
    out.push({ set, person, w, truth, rule: it.errors || [], f, ai: p && { label: p.label, probs: Object.fromEntries(model.classes.map((c, i) => [c, +p.probs[i].toFixed(3)])) }, depth: it.depth });
};
// ALEX-GYM-1 深蹲
const alex = await analyzeExercise(S + '/datasets/alexgym', EXERCISES[0]);
for (const r of alex.results) { const items = r.items.filter(i => !i.front); if (!items.length || !r.labels.heel) continue; for (const it of items.slice(0, 1)) push('alex', r.video, 'squat', r.labels.heel === 'bad' ? 'heel' : 'ok', it, shipped('squat')); }
// EC3D
const ec = JSON.parse(await readFile(S + '/ec3d-data2/ec3d.json', 'utf8'));
const e = await analyzeAll(Array.isArray(ec) ? ec : ec.sequences);
for (const r of e.results) { if (r.items.length !== 1 || r.items[0].front || !r.info.truth) continue; push('ec3d', r.subject, r.workout, r.info.truth, r.items[0], ['squat', 'lunge', 'pushup'].includes(r.workout) ? shipped(r.workout) : null); }
// Mendeley（側面）：每個人用沒看過他的模型
const syn = []; for (const id of 'ABCDEFGH') syn.push(...(await buildDataset(await syntheticSubject(id))).rows);
const real = []; for (const f of ['mendeley-rows', 'mmfit-rows']) real.push(...readRowsTable(await readFile(R + '/tools/data/' + f + '.json', 'utf8')));
const { videos } = await collect(S + '/datasets/mendeley/rec', i => i.camera === 'side');
const cache = new Map();
for (const v of videos) { const w = v.exercise === 'squat' ? 'squat' : 'pushup', side = v.sides.A; if (!side) continue; const key = w + v.subject;
    if (!cache.has(key)) cache.set(key, trainModel(w, syn.filter(r => r.workout === w).concat(real.filter(r => r.workout === w && !String(r.subject).includes(v.subject)))));
    for (const it of side.items) if (!it.front) push('mendeley', v.subject, w, v.quality === 'good' ? 'good' : 'bad', it, cache.get(key)); }
await writeFile(S + '/acc_exp/pool.json', JSON.stringify(out));
const count = {}; for (const r of out) { const k = [r.set, r.w, r.truth].join(' '); count[k] = (count[k] || 0) + 1; } console.log(count);
console.log('留一個人對得上嗎：', [...new Set(real.map(r => r.subject))].slice(0, 6), videos[0].subject);
