// AI 考真人（12/28，tools/ai-exam.mjs）：同一批、別人標過對錯的真人，AI 和規則各說對幾下
//   真人的資料不放進 repo，這裡用火柴人核對算法：訓練時看過的人，考他的 AI 沒教過他；教練只評腳掌的，說別的錯不算冤枉；路徑錯了會說
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import MODELS from '../js/analysis/ai-model.js';
import { voteOf, aiJudgeFeatures, judgeRep } from '../js/analysis/ai-judge.js';
import { itemFeatures } from '../js/analysis/features.js';
import { trainModel } from '../js/analysis/forest.js';
import { analyzeOne } from '../js/data/report-core.js';
import { examiner, main, reportText, right } from '../tools/ai-exam.mjs';
import { standardLabel } from '../tools/evaluate.mjs';
import { allRows } from '../tools/totals.mjs';
import { syntheticSet } from './synthetic-sets.mjs';

const person = (subject, at) => ['good', 'lean', 'heel'].flatMap(condition => [0, 1, 2, 3].map(i => ({
    subject, workout: 'squat', condition, ruleErrors: condition === 'good' ? [] : [condition],
    features: { min: 80, seconds: 2, similarity: 90, sway: 1, stalls: 0, lean: condition === 'lean' ? at + i : at - 20 + i, heel: condition === 'heel' ? 15 + i : i }
})));

test('考訓練時看過的人：那個人不教，重新訓練一次再考他；沒看過的人、沒教過的動作用網站的 AI', async () => {
    const base = [...person('s001', 60), ...person('s002', 50), ...person('A', 55)], of = await examiner({ base }), site = MODELS.models.find(m => m.workout === 'squat');
    assert.deepEqual(of('squat', 's001'), trainModel('squat', base.filter(r => r.subject !== 's001')));
    assert.equal(of('squat', 's001'), of('squat', 's001'), '同一個人只練一次');
    assert.notDeepEqual(of('squat', 's001'), of('squat', 's002'));
    for (const model of [of('squat'), of('squat', 's009'), of('squat', null)]) assert.equal(model, site);
    assert.equal(of('lunge', 's001'), MODELS.models.find(m => m.workout === 'lunge'));
});

test('一下說對了沒：做對的要說做對，做錯的要說得出是哪一種；教練只評腳掌的，說上身前傾不算冤枉', async () => {
    const [model] = MODELS.models.filter(m => m.workout === 'squat'), one = async c => (await analyzeOne(syntheticSet('K', 'squat', c, 1).text)).items;
    const good = (await one('good'))[0], lean = (await one('lean')).find(it => it.errors.includes('lean') && it.features.lean > 55);
    assert.equal(right(model, { item: good, workout: 'squat', truth: 'good' }), true);
    assert.equal(right(model, { item: lean, workout: 'squat', truth: 'lean' }), true);
    assert.equal(right(model, { item: lean, workout: 'squat', truth: 'heel' }), false);
    assert.equal(right(model, { item: lean, workout: 'squat', truth: 'good' }), false);
    assert.equal(right(model, { item: lean, workout: 'squat', truth: 'good', only: 'heel' }), true);
    // 和網站說的一樣
    const f = itemFeatures('squat', lean), { label, confidence, good: sure } = voteOf(model, f), site = aiJudgeFeatures('squat', f);
    assert.deepEqual([label, confidence, sure], [site.label, site.confidence, site.good]);
    assert.equal(judgeRep('squat', lean).ai.label, label);
});

test('故意做錯的照標準標：超過的是做錯，差一點點的是做對，只有別的錯的不用；做對的照原本的', () => {
    const row = (condition, ruleErrors) => ({ condition, ruleErrors, conditionName: condition === 'good' ? '做對' : '故意上身前傾' });
    assert.deepEqual(standardLabel(row('lean', ['lean', 'heel'])), row('lean', ['lean', 'heel']));
    assert.deepEqual(standardLabel(row('lean', [])), { condition: 'good', ruleErrors: [], conditionName: '做對' });
    assert.equal(standardLabel(row('lean', ['heel'])), null);
    assert.deepEqual(standardLabel(row('good', ['heel'])), row('good', ['heel']), '資料標做對的不改');
});

test('印出來的表：每一組、每一種各一列，AI 和規則並排，有範圍、幾個人', () => {
    const rows = [1, 2, 3, 4].flatMap(p => [
        { group: 'good', line: '深蹲，EC3D', source: 'EC3D', person: 'E' + p, all: 1, ai: 1, rules: p > 1 ? 1 : 0 },
        { group: 'bad', line: '弓箭步，EC3D', source: 'EC3D', person: 'E' + p, all: 1, ai: p > 2 ? 1 : 0, rules: 1 }
    ]);
    const text = reportText(rows);
    assert.match(text, /\| \*\*五份公開資料：做對的，沒被說做錯\*\* \| 4／4（100%） \| 至少約 25% \| 3／4（75%） \| .+ \| 4 \|/);
    assert.match(text, /\| 弓箭步，EC3D \| 2／4（50%） \|/);
    assert.doesNotMatch(text, /NaN|undefined|REHAB24/);
});

test('路徑錯了要說，不能悄悄少一份；參數不對說用法', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'exam-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    await assert.rejects(allRows({ zenodo: [dir] }), /--zenodo：.+沒有讀到任何一段/);
    for (const args of [[], ['--out', 'x.md'], ['--zenodo'], ['--ec3d', 'a.json', 'b']]) await assert.rejects(main(args), Error, args.join(' '));
});
