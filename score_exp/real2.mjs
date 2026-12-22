// 「AI 評分」在真人身上合不合理：每一份公開資料的每一下 → 相似度、AI 覺得做對的把握、分數；照「做對／做錯」分開看
//   node real.mjs <專案> <輸出 json>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets';
const [, , W, OUT] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { judgeRep, repScore } = await imp('js/analysis/ai-judge.js');
const { markOf } = await imp('js/analysis/score-card.js'); const rows = [];
const add = (set, who, workout, label, view, model, items) => items.forEach((it, i) => {
    const j = judgeRep(workout, it); const mk = markOf(workout, it);
    rows.push({ mk, set, who, workout, label, view, model, n: i + 1, of: items.length, front: !!it.front, min: it.min ?? null, depth: it.depth ?? null, errors: it.errors || [], sim: it.similarity ?? null, good: j ? j.ai.good : null, ai: j ? j.ai.label : null, score: j ? repScore(workout, it, j.ai) : null, sec: it.end - it.start, features: it.features || null });
});
const only = process.argv[4];
if (!only || only === 'mendeley') { const m = await imp('tools/mendeley.mjs'); const { videos } = await m.collect(D + '/mendeley/rec');
    for (const v of videos) for (const s of ['A', 'B']) if (v.sides[s]) add('Mendeley', v.subject, v.exercise === 'squat' ? 'squat' : 'pushup', v.quality, v.camera, s, v.sides[s].items); }
if (!only || only === 'zenodo') { const z = await imp('tools/zenodo-squat.mjs'); const { results } = await z.analyzeFolder(D + '/zenodo_squat_18859797/data');
    for (const r of results) add('Zenodo', r.subject, 'squat', r.info.tag, r.view, 'A', r.items); }
if (!only || only === 'ec3d') { const e = await imp('tools/ec3d.mjs'); const { results } = await e.analyzeAll(JSON.parse(readFileSync(S + '/ec3d-data2/ec3d.json', 'utf8')).sequences ?? JSON.parse(readFileSync(S + '/ec3d-data2/ec3d.json', 'utf8')));
    for (const r of results) add('EC3D', r.subject, r.workout, r.label, 'side', 'A', r.items); }
if (!only || only === 'alex') { const a = await imp('tools/alexgym.mjs'); for (const ex of a.EXERCISES) { const r = await a.analyzeExercise(D + '/alexgym', ex); if (r.why) { console.log(ex.id, r.why); continue; }
    for (const x of r.results) add('ALEX', x.video, ex.id, Object.entries(x.labels).filter(([, v]) => v === 'bad').map(([k]) => k).join('+') || 'ok', 'side', 'A', x.items.map(it => ({ ...it, _deep: x.depth }))); } }
if (!only || only === 'mmfit') { const f = await imp('tools/mmfit.mjs'); for (const [ex, rec, w] of [['pushups', 'rec', 'pushup'], ['squats', 'rec2', 'squat'], ['lunges', 'rec2', 'lunge']]) { const { sets } = await f.collect(D + '/mmfit/labels', D + '/mmfit/' + rec, ex);
    for (const s of sets) for (const side of ['A', 'B']) if (s.sides[side]) add('MM-Fit', s.workout ?? s.session ?? '?', w, 'none', s.sides[side].view, side, s.sides[side].items ?? s.sides[side].reps ?? []); } }
writeFileSync(OUT, JSON.stringify(rows)); console.log(rows.length, '下');
