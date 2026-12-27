// 以前只看過火柴人的 AI（12/15 以前的做法），在同一批 Mendeley 做對的深蹲、REHAB24-6 上說做對幾下
const W = process.argv[2], S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', D = S + 'datasets/', m = p => import(W + '/' + p);
const { allRows } = await m('tools/totals.mjs'), { right } = await m('tools/ai-exam.mjs'), { cartoonRows } = await m('tools/train.mjs'), { trainModel } = await m('js/analysis/forest.js');
const base = await cartoonRows([...'ABCDEFGH']), of = new Map(['squat', 'pushup', 'lunge', 'plank'].map(w => [w, trainModel(w, base)]));
const rows = (await allRows({ ec3d: [S + 'ec3d-data2/ec3d.json'], zenodo: [D + 'zenodo_squat_18859797/data'], alex: [D + 'alexgym'], mendeley: [D + 'mendeley/rec'] })).filter(r => r.rep), by = {};
for (const r of rows) { const k = r.total + ' ' + r.line, o = by[k] || (by[k] = [0, 0]), t = by['合計 ' + r.total] || (by['合計 ' + r.total] = [0, 0]), ok = right(of.get(r.rep.workout), r.rep) ? 1 : 0; o[0] += ok; o[1]++; t[0] += ok; t[1]++; }
for (const [k, [a, b]] of Object.entries(by)) console.log(k, a + '／' + b, (a / b * 100).toFixed(1) + '%');
