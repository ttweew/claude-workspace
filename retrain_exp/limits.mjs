// 網站現在的 AI：每一種錯，數字慢慢加大到多少才說錯（規則的門檻是我們照專業訂的）
const W = process.argv[2], m = p => import(W + '/' + p);
const MODELS = (await m('js/analysis/ai-model.js')).default, { learnedLimit } = await m('tools/evaluate.mjs'), { sideRules, errorShort } = await m('js/analysis/form.js'), { buildDataset } = await m('tools/dataset.mjs'), { syntheticSubject } = await m('tests/synthetic-sets.mjs'), { readRowsTable } = await m('tools/real-mix.mjs');
const { readFile } = await import('node:fs/promises');
const syn = (await buildDataset([...'ABCDEFGH'].flatMap(s => syntheticSubject(s)))).rows, real = [], yolo = readRowsTable(await readFile(W + '/tools/data/yolo-rows.json', 'utf8'));
for (const f of ['mendeley', 'mmfit']) real.push(...readRowsTable(await readFile(W + '/tools/data/' + f + '-rows.json', 'utf8')));
for (const [name, models, rows] of [['MediaPipe', MODELS.models, [...syn, ...real]], ['YOLO', MODELS.yolo.models, [...syn, ...yolo]]]) for (const mo of models) {
    const own = rows.filter(r => r.workout === mo.workout && (real.includes(r) || yolo.includes(r))), use = own.length ? own : rows;
    console.log(name, mo.workout, sideRules(mo.workout).filter(r => mo.features.includes(r.id) && mo.classes.includes(r.id)).map(r => errorShort(r.id) + ' AI ' + learnedLimit(mo, use, r.id) + '／規則 ' + r.why.limit + r.why.unit).join('、'));
}
