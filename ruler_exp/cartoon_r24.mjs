const W = process.argv[2], S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', D = S + 'datasets/', m = p => import(W + '/' + p);
const { readFile } = await import('node:fs/promises');
const R24 = await m('tools/rehab24.mjs'), { parseRecording, analyzeRecording } = await m('js/data/replay-core.js'), { itemFeatures } = await m('js/analysis/features.js'), { voteOf } = await m('js/analysis/ai-judge.js'), { cartoonRows } = await m('tools/train.mjs'), { trainModel } = await m('js/analysis/forest.js');
const base = await cartoonRows([...'ABCDEFGH']), of = new Map(['squat', 'pushup', 'lunge'].map(w => [w, trainModel(w, base)])), by = {};
for (const set of JSON.parse(await readFile(D + 'rehab24/sets.json', 'utf8'))) {
    const { workout } = R24.EXERCISES[set.exercise];
    if (!workout || set.view !== 'side') continue;
    let p; try { p = parseRecording(await readFile(D + 'rehab24/rec/' + set.name + '.json', 'utf8')); } catch { continue; }
    for (const rep of (await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout })).reps) { const i = R24.labelOf(rep, set); if (i < 0 || rep.front) continue; const c = set.reps[i].correct, ok = (voteOf(of.get(workout), itemFeatures(workout, rep)).label === 'good') === c; for (const k of [workout + (c ? ' 做對' : ' 做錯'), '合計' + (c ? ' 做對' : ' 做錯')]) { const o = by[k] || (by[k] = [0, 0]); o[0] += ok; o[1]++; } }
}
for (const [k, [a, b]] of Object.entries(by)) console.log(k, a + '／' + b, (a / b * 100).toFixed(1) + '%');
