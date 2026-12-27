// 彩排：EC3D 的 4 位（真的有人做錯）當成 1 月的人，加進 #242 之後的練習題一起教，標法試三種
//   指令：故意做錯的就標那一種錯；超過才教：量出來沒超過標準的不教；照標準：沒超過的標做對
// 用法：node labels.mjs <專案> <ec3d.json> [種子數]
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
const [W, EC, SEEDS = '5'] = process.argv.slice(2), m = p => import(W + '/' + p);
const D = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets/rehab24/';
const { analyzeAll, subjectCodes } = await m('tools/ec3d.mjs'), { checkSequence } = await m('tools/ec3d-convert.mjs');
const { datasetRows } = await m('js/data/dataset.js'), { readRowsTable } = await m('tools/real-mix.mjs'), { rulePrediction, standardLabel, learnedLimit } = await m('tools/evaluate.mjs');
const { trainModel } = await m('js/analysis/forest.js'), { voteOf } = await m('js/analysis/ai-judge.js'), { cartoonRows } = await m('tools/train.mjs'), { itemFeatures } = await m('js/analysis/features.js');
const { EXERCISES, scoreSet } = await m('tools/rehab24.mjs');
const data = JSON.parse(await readFile(EC, 'utf8')), codes = subjectCodes(data.sequences.filter(s => checkSequence(s) === null));
const ec = [];
for (const r of (await analyzeAll(data.sequences, { codes })).results) {
    if (r.items.length !== 1 || !r.info.truth || !r.subject) continue;
    ec.push(...datasetRows({ subject: r.subject, workout: r.workout, condition: r.info.truth, name: '' }, r.items));
}
const of = (rows, w) => rows.filter(r => r.workout === w), people = rows => [...new Set(rows.map(r => r.subject))].sort();
const base = [...await cartoonRows([...'ABCDEFGH']), ...(await Promise.all(['mendeley', 'mmfit'].map(f => readFile(W + '/tools/data/' + f + '-rows.json', 'utf8')))).flatMap(readRowsTable)];
// 物理治療師說做對的（從來沒拿來教）：加了 1 月的人會不會變嚴
const goods = [];
for (const set of JSON.parse(await readFile(D + 'sets.json', 'utf8'))) {
    const { workout } = EXERCISES[set.exercise], file = D + 'rec/' + set.name + '.json';
    if (!workout || set.view !== 'side' || !existsSync(file)) continue;
    const { analyzeRecording, parseRecording } = await m('js/data/replay-core.js'), { labelOf } = await m('tools/rehab24.mjs');
    const p = parseRecording(await readFile(file, 'utf8')), r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout });
    for (const rep of r.reps) { const i = labelOf(rep, set); if (i >= 0 && !rep.front && set.reps[i].correct) goods.push({ workout, features: itemFeatures(workout, rep) }); }
}
const HOW = {
    '沒加': () => [],
    '指令': rows => rows,
    '超過才教': rows => rows.filter(r => r.condition === 'good' ? !r.ruleErrors.length : r.ruleErrors.includes(r.condition)),
    '照標準': rows => rows.map(standardLabel).filter(Boolean)
};
const pct = (a, b) => (b ? (Math.round(a * 10) / 10) + '／' + b + ' ' + (a / b * 100).toFixed(1) + '%' : '—'), seeds = [...Array(+SEEDS).keys()].map(i => i + 1);
for (const w of ['lunge', 'plank', 'squat']) {
    const mine = of(ec, w), old = of(base, w), kinds = [...new Set(mine.map(r => r.condition))], g = of(goods, w);
    console.log('\n== ' + w + '：練習題 ' + old.length + ' 下、EC3D ' + mine.length + ' 下（' + people(mine).join(',') + '）；規則 ' + kinds.map(c => { const x = mine.filter(r => r.condition === c); return c + ' ' + pct(x.filter(r => rulePrediction(r) === c).length, x.length); }).join('、'));
    for (const [name, pick] of Object.entries(HOW)) {
        const hit = Object.fromEntries(kinds.map(c => [c, 0])); let fair = 0;
        for (const seed of seeds) {
            for (const p of people(mine)) {
                const model = trainModel(w, [...old, ...pick(mine.filter(r => r.subject !== p))], { seed });
                for (const r of mine.filter(x => x.subject === p)) hit[r.condition] += voteOf(model, r.features).label === r.condition ? 1 / seeds.length : 0;
            }
            const all = trainModel(w, [...old, ...pick(mine)], { seed });
            fair += g.filter(x => voteOf(all, x.features).label === 'good').length / seeds.length;
        }
        console.log('  ' + name + '（多 ' + pick(mine).length + ' 下）：' + kinds.map(c => c + ' ' + pct(hit[c], mine.filter(r => r.condition === c).length)).join('、') + '；合起來 ' + pct(Object.values(hit).reduce((a, b) => a + b, 0), mine.length) + '；REHAB24-6 做對的 ' + pct(fair, g.length));
    }
}
