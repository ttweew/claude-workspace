// 真人、有人標過對錯、AI 從來沒看過的：現在的 AI、照標準標的 AI、規則，各說做對的有幾成、做錯的有沒有說錯
//   REHAB24-6（10 人，物理治療師標對錯，沒寫錯在哪）、REHAB26（5 人，深蹲腳跟離地）、EC3D、ALEX-GYM-1（教練）、Mendeley／MM-Fit（一次留一個人）
import { readFile, readdir } from 'node:fs/promises';
const [W, EC, ALEX, SPAN, SEEDS = '3'] = process.argv.slice(2), D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/', m = p => import(W + '/' + p);
const { analyzeRecording, parseRecording } = await m('js/data/replay-core.js'), { datasetRows } = await m('js/data/dataset.js'), R24 = await m('tools/rehab24.mjs'), R26 = await m('tools/rehab26.mjs'), { readNpy } = await m('tools/npy.mjs');
const { analyzeAll } = await m('tools/ec3d.mjs'), { buildDataset } = await m('tools/dataset.mjs'), { rulePrediction } = await m('tools/evaluate.mjs');
const { trainModel } = await m('js/analysis/forest.js'), { voteOf } = await m('js/analysis/ai-judge.js'), { syntheticSubject } = await m('tests/synthetic-sets.mjs'), { errorRule } = await m('js/analysis/form.js');
const { analyzeExercise, EXERCISES: EX } = await m('tools/alexgym.mjs'), MODELS = (await m('js/analysis/ai-model.js')).default;
const exam = [];   // { from, workout, truth: 'good' | 錯誤代號 | 'wrong', row }
const put = (from, workout, truth, items) => { for (const row of datasetRows({ subject: from, workout, condition: truth, name: '' }, items)) exam.push({ from, workout, truth, row }); };
for (const set of JSON.parse(await readFile(D + 'rehab24/sets.json', 'utf8'))) {
    const ex = R24.EXERCISES[set.exercise];
    if (!ex || !ex.workout || set.view === 'front') continue;
    let p; try { p = parseRecording(await readFile(D + 'rehab24/rec/' + set.name + '.json', 'utf8')); } catch { continue; }
    const r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: ex.workout });
    r.reps.forEach(rep => { const i = R24.labelOf(rep, set); if (i >= 0 && !rep.front) put('REHAB24 ' + (set.view === 'side' ? '側面' : '斜 45°'), ex.workout, set.reps[i].correct ? 'good' : 'wrong', [rep]); });
}
const data = JSON.parse(await readFile(EC, 'utf8'));
for (const r of (await analyzeAll(data.sequences)).results) if (r.items.length === 1) { const c = r.workout === 'squat' && r.label === 1 ? 'good' : r.workout === 'lunge' && (r.label === 1 || r.label === 6) ? (r.label === 1 ? 'good' : 'knee') : r.workout === 'plank' && r.label === 7 ? 'sag' : r.workout === 'plank' && r.label === 8 ? 'pike' : null; if (c) put('EC3D', r.workout, c, r.items); }
for (const r of (await analyzeExercise(ALEX, EX.find(e => e.id === 'squat'))).results) if (r.items.length === 1 && (r.labels.heel === 'ok' || r.labels.heel === 'bad')) put('ALEX', 'squat', r.labels.heel === 'bad' ? 'heel' : 'good', r.items);
const syn = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows, over = r => (r.features[r.condition] ?? -99) >= errorRule(r.workout, r.condition).why.limit;
const other = JSON.parse(await readFile(SPAN, 'utf8')), of = (rows, w) => rows.filter(r => r.workout === w);
export const standard = w => {
    const rows = of(other, w), out = rows.filter(r => r.condition === 'good');
    for (const c of [...new Set(rows.map(r => r.condition))].filter(x => x !== 'good')) {
        const by = new Map();
        for (const r of rows) if (r.condition === c) { const k = r.file + '|' + r.n; (by.get(k) || by.set(k, []).get(k)).push(r); }
        let i = 0;
        for (const versions of by.values()) { const r = versions[i++ % versions.length]; if (over(r)) out.push(r); else if (rulePrediction(r) === 'good') out.push({ ...r, condition: 'good', made: true }); }
    }
    return out;
};
// 火柴人也照標準標：故意做錯、但是沒超過標準的，就是做對
const synStd = syn.flatMap(r => (r.condition === 'good' || r.ruleErrors.includes(r.condition) ? [r] : r.ruleErrors.length ? [] : [{ ...r, condition: 'good' }]));
console.log('火柴人 ' + syn.length + ' 下，照標準標以後 ' + synStd.length + ' 下，改成做對的 ' + synStd.filter((r, i) => r.condition === 'good').length + '（本來 ' + syn.filter(r => r.condition === 'good').length + '）');
const seeds = [...Array(+SEEDS).keys()].map(i => i + 1), W3 = ['squat', 'pushup', 'lunge', 'plank'], now = Object.fromEntries(MODELS.models.map(x => [x.workout, x]));
const fresh = Object.fromEntries(W3.map(w => [w, seeds.map(seed => trainModel(w, [...of(syn, w), ...standard(w)], { seed }))]));
const both = Object.fromEntries(W3.map(w => [w, seeds.map(seed => trainModel(w, [...of(synStd, w), ...standard(w)], { seed }))]));
const judges = { '規則': r => [rulePrediction(r)], '現在的 AI': r => [voteOf(now[r.workout], r.features).label], '真人照標準標': r => fresh[r.workout].map(x => voteOf(x, r.features).label), '火柴人也照標準標': r => both[r.workout].map(x => voteOf(x, r.features).label) };
const { learnedLimit } = await m('tools/evaluate.mjs'), { sideRules } = await m('js/analysis/form.js');
for (const w of W3) for (const [n, mo, tr] of [['現在的', now[w], [...of(syn, w), ...standard(w)]], ['真人照標準', fresh[w][0], [...of(syn, w), ...standard(w)]], ['都照標準', both[w][0], [...of(synStd, w), ...standard(w)]]]) console.log(w, n, sideRules(w).map(r => r.id + ' ' + learnedLimit(mo, standard(w).length ? standard(w) : tr, r.id) + '／' + Math.round(r.why.limit * 10) / 10).join('、'));
const pct = (a, b) => (b ? (Math.round(a * 10) / 10) + '／' + b + '（' + (a / b * 100).toFixed(1) + '%）' : '—');
console.log('| 誰 | 動作 | 標的 | ' + Object.keys(judges).join(' | ') + ' |\n|---|---|---|---|---|---|---|');
const keys = [...new Set(exam.map(e => [e.from, e.workout, e.truth].join('|')))];
for (const k of keys.sort()) {
    const [from, w, truth] = k.split('|'), rows = exam.filter(e => [e.from, e.workout, e.truth].join('|') === k).map(e => e.row);
    // 做對：說做對的；標了哪一種錯：說那一種的；只標做錯：說任何一種錯的
    const hit = labels => labels.reduce((n, l) => n + (truth === 'good' ? l === 'good' : truth === 'wrong' ? l !== 'good' : l === truth), 0) / labels.length;
    console.log('| ' + [from, w, { good: '做對', wrong: '做錯（沒寫錯在哪）' }[truth] || truth, ...Object.values(judges).map(j => pct(rows.reduce((n, r) => n + hit(j(r)), 0), rows.length))].join(' | ') + ' |');
}
