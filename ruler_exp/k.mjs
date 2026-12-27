const W = process.argv[2], m = p => import(W + '/' + p);
const { analyzeOne } = await m('js/data/report-core.js'), { syntheticSet } = await m('tests/synthetic-sets.mjs'), { judgeReps, repScore } = await m('js/analysis/ai-judge.js');
for (const [w, c] of [['squat', 'good'], ['squat', 'lean'], ['squat', 'heel'], ['pushup', 'good'], ['pushup', 'sag'], ['pushup', 'pike'], ['lunge', 'good'], ['lunge', 'lean'], ['lunge', 'knee'], ['plank', 'sag'], ['plank', 'pike']]) {
    const r = await analyzeOne(syntheticSet('K', w, c, 1).text), j = judgeReps(w, r.items);
    console.log(w, c, r.items.map((it, i) => (c === 'good' ? '' : it.features[c]) + (it.errors.length ? '✗' : '○') + repScore(w, it, j[i].ai)).join('  '));
}
