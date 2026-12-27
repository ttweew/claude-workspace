// 真人、有人標過對錯、AI 沒看過的：以前的 AI、現在的 AI、規則（同一批每一下）；分數的中位數也比
//   用法：node exam.mjs <專案> <以前的模型> <現在的模型>
import { readFile } from 'node:fs/promises';
const [W, OLD, NEW] = process.argv.slice(2), S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', D = S + 'datasets/', m = p => import(W + '/' + p);
const { analyzeRecording, parseRecording } = await m('js/data/replay-core.js'), { datasetRows } = await m('js/data/dataset.js'), R24 = await m('tools/rehab24.mjs');
const { analyzeAll } = await m('tools/ec3d.mjs'), { rulePrediction } = await m('tools/evaluate.mjs'), { predictModel } = await m('js/analysis/forest.js'), J = await m('js/analysis/ai-judge.js'), { analyzeExercise, EXERCISES: EX } = await m('tools/alexgym.mjs'), { analyzeFolder } = await m('tools/zenodo-squat.mjs');
const { depthScale } = await m('js/analysis/reps.js'), { SQUAT_CONFIG } = await m('js/analysis/squat.js'), { PUSHUP_CONFIG, LUNGE_CONFIG } = await m('js/analysis/workouts.js');
const exam = [];
const put = (from, workout, truth, items) => { for (const it of items) for (const row of datasetRows({ subject: from, workout, condition: truth, name: '' }, [it])) exam.push({ from, workout, truth, row, item: it }); };
for (const set of JSON.parse(await readFile(D + 'rehab24/sets.json', 'utf8'))) {
    const ex = R24.EXERCISES[set.exercise];
    if (!ex || !ex.workout || set.view === 'front') continue;
    let p; try { p = parseRecording(await readFile(D + 'rehab24/rec/' + set.name + '.json', 'utf8')); } catch { continue; }
    const r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: ex.workout });
    r.reps.forEach(rep => { const i = R24.labelOf(rep, set); if (i >= 0 && !rep.front) put('REHAB24 ' + (set.view === 'side' ? '側面' : '斜45°'), ex.workout, set.reps[i].correct ? 'good' : 'wrong', [rep]); });
}
for (const r of (await analyzeAll(JSON.parse(await readFile(S + 'ec3d-data/ec3d.json', 'utf8')).sequences)).results) if (r.items.length === 1) { const c = r.workout === 'squat' && r.label === 1 ? 'good' : r.workout === 'lunge' && (r.label === 1 || r.label === 6) ? (r.label === 1 ? 'good' : 'knee') : r.workout === 'plank' && r.label === 7 ? 'sag' : r.workout === 'plank' && r.label === 8 ? 'pike' : null; if (c) put('EC3D', r.workout, c, r.items); }
for (const r of (await analyzeExercise(D + 'alexgym', EX.find(e => e.id === 'squat'))).results) if (r.items.length === 1 && (r.labels.heel === 'ok' || r.labels.heel === 'bad')) put('ALEX', 'squat', r.labels.heel === 'bad' ? 'heel' : 'good', r.items);
for (const r of (await analyzeFolder(D + 'zenodo_squat_18859797')).results) if (r.info.truth === 'good' && r.items.length === 1 && !r.items[0].front) put('Zenodo', 'squat', 'good', r.items);
const load = async f => new Map((await import(f)).default.models.map(x => [x.workout, x]));
const models = { '以前的 AI': await load(OLD), '現在的 AI': await load(NEW) };
const vote = (mo, f) => { const { probs } = predictModel(mo, f), v = probs.map((p, i) => (i === 0 || typeof f[mo.classes[i]] === 'number' ? p : 0)), all = v.reduce((a, b) => a + b, 0) || 1, top = v.indexOf(Math.max(...v)); return { label: mo.classes[top], good: v[0] / all }; };
const pct = (a, b) => (b ? a + '／' + b + '（' + Math.round(a / b * 100) + '%）' : '—'), hit = (l, t) => (t === 'good' ? l === 'good' : t === 'wrong' ? l !== 'good' : l === t);
const med = v => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? Math.round(s[Math.floor(s.length / 2)]) : '—'; };
const score = (mo, e) => { const p = Math.min(1, vote(mo, e.row.features).good / 0.7), s = e.row.features.similarity; return 100 * p * (typeof s === 'number' ? s / 100 : 1); };
console.log('| 誰 | 動作 | 標的 | 規則 | ' + Object.keys(models).join(' | ') + ' | 分數中位數（不含深度）以前 → 現在 |\n|---|---|---|---|---|---|---|');
const total = {};
for (const k of [...new Set(exam.map(e => [e.from, e.workout, e.truth].join('|')))].sort()) {
    const [from, w, truth] = k.split('|'), rows = exam.filter(e => e.from === from && e.workout === w && e.truth === truth);
    const got = { rule: rows.filter(e => hit(rulePrediction(e.row), truth)).length, ...Object.fromEntries(Object.entries(models).map(([n, mo]) => [n, rows.filter(e => hit(vote(mo.get(w), e.row.features).label, truth)).length])) };
    const t = truth === 'good' ? 'good' : truth === 'wrong' ? 'wrong' : 'kind'; total[t] = total[t] || { n: 0 }; total[t].n += rows.length; for (const [n, v] of Object.entries(got)) total[t][n] = (total[t][n] || 0) + v;
    console.log('| ' + [from, w, truth, ...Object.values(got).map(v => pct(v, rows.length)), Object.values(models).map(mo => med(rows.map(e => score(mo.get(w), e)))).join(' → ')].join(' | ') + ' |');
}
for (const [t, v] of Object.entries(total)) console.log('合計 ' + t + '：規則 ' + pct(v.rule, v.n) + '、以前的 AI ' + pct(v['以前的 AI'], v.n) + '、現在的 AI ' + pct(v['現在的 AI'], v.n));
