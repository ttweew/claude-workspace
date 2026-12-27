// 每一下 AI 評分（0～100，照網站的算法，含夠不夠深）的中位數：node medians.mjs <專案>
import { readFile } from 'node:fs/promises';
const W = process.argv[2], S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', D = S + 'datasets/', m = p => import(W + '/' + p);
const { allRows } = await m('tools/totals.mjs'), { examiner } = await m('tools/ai-exam.mjs'), { repScore, voteOf } = await m('js/analysis/ai-judge.js'), { itemFeatures } = await m('js/analysis/features.js'), R24 = await m('tools/rehab24.mjs'), { parseRecording, analyzeRecording } = await m('js/data/replay-core.js');
const of = await examiner(), got = new Map(), put = (k, v) => (got.get(k) || got.set(k, []).get(k)).push(v);
const score = (workout, item, model) => repScore(workout, item, voteOf(model, itemFeatures(workout, item)));
for (const r of await allRows({ ec3d: [S + 'ec3d-data2/ec3d.json'], zenodo: [D + 'zenodo_squat_18859797/data'], alex: [D + 'alexgym'], mendeley: [D + 'mendeley/rec'] })) if (r.rep) put((r.total === 'good' ? '做對 ' : '做錯 ') + r.line, score(r.rep.workout, r.rep.item, of(r.rep.workout, r.source === 'Mendeley' ? r.person : null)));
for (const set of JSON.parse(await readFile(D + 'rehab24/sets.json', 'utf8'))) {
    const { name, workout } = R24.EXERCISES[set.exercise];
    if (!workout || set.view !== 'side') continue;
    let p; try { p = parseRecording(await readFile(D + 'rehab24/rec/' + set.name + '.json', 'utf8')); } catch { continue; }
    for (const rep of (await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout })).reps) { const i = R24.labelOf(rep, set); if (i >= 0 && !rep.front) put((set.reps[i].correct ? '做對 ' : '做錯 ') + name + '，REHAB24-6 側面', score(workout, rep, of(workout))); }
}
for (const [k, v] of got) { const s = v.filter(Number.isFinite).sort((a, b) => a - b), q = p => s[Math.floor(p * (s.length - 1))]; console.log(k + '：' + s.length + ' 下，中位數 ' + q(0.5) + '（中間一半 ' + q(0.25) + '～' + q(0.75) + '），90 分以上 ' + Math.round(s.filter(x => x >= 90).length / s.length * 100) + '%，60 以下 ' + Math.round(s.filter(x => x < 60).length / s.length * 100) + '%'); }
