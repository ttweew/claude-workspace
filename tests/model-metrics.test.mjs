// 一支影片兩個模型的四個指標（12/1，js/analysis/model-compare.js 的 errorCounts）：每一下的標準答案和模型報的錯誤比，數四格
//   抓到、漏掉、誤報、沒事和實測報表同一個算法；模型沒數到的、判斷不了的（YOLO 的腳跟離地）、還沒標的、被改過的代號不算
//   12/5：每一列是照時間配好的一下（matchReps、repsInRows），模型中間漏數一下，後面不會對錯
import test from 'node:test';
import assert from 'node:assert/strict';
import { errorCounts, matchReps, repsInRows } from '../js/analysis/model-compare.js';
import { scores, percentText } from '../js/data/metrics.js';
import { conditionsFor } from '../js/data/test-mode.js';

const isTruth = id => conditionsFor('squat').some(c => c.id === id);

test('四格：故意做錯的那一下報了那種錯才算抓到；做對的報了任何錯是誤報', () => {
    const truths = ['good', 'good', 'lean', 'lean', 'heel', 'good'];
    const reps = [{ errors: [] }, { errors: ['lean'] }, { errors: ['lean'] }, { errors: [] }, { errors: ['lean'] }, { errors: [] }];
    const r = errorCounts(truths, reps, { isTruth });
    assert.deepEqual(r, { counts: { tp: 1, fn: 2, fp: 1, tn: 2 }, used: 6, missing: 0, skipped: 0 });
    // 和老師的四個指標接起來：精確率 1/2、召回率 1/3、準確率 3/6、F1 2/5
    const s = scores(r.counts);
    assert.deepEqual([s.precision, s.accuracy, s.f1].map(percentText), ['50%', '50%', '40%']);
    assert.equal(percentText(s.recall), '33.3%');
});

test('不算的：模型沒數到的、判斷不了的（沒有腳跟的模型）、還沒標的、被改過的代號', () => {
    const truths = ['heel', 'lean', null, 'constructor', 'good', 'good'];
    const reps = [{ errors: [] }, { errors: ['lean'] }, { errors: [] }, { errors: [] }];
    const noFeet = id => id !== 'heel';
    const r = errorCounts(truths, reps, { judged: noFeet, isTruth });
    assert.deepEqual(r, { counts: { tp: 1, fn: 0, fp: 0, tn: 0 }, used: 1, missing: 2, skipped: 1 });
    assert.deepEqual(errorCounts(null, null), { counts: { tp: 0, fn: 0, fp: 0, tn: 0 }, used: 0, missing: 0, skipped: 0 });
    assert.deepEqual(errorCounts(['good'], [{ errors: 'lean' }], { isTruth }).counts, { tp: 0, fn: 0, fp: 0, tn: 1 });
    // 這一列這個模型沒數到（repsInRows 給 null）：不算
    assert.deepEqual(errorCounts(['good'], [null], { isTruth }), { counts: { tp: 0, fn: 0, fp: 0, tn: 0 }, used: 0, missing: 1, skipped: 0 });
});

test('照時間配對：A 中間漏數故意前傾的那一下，後面那一下不會拿去對前傾的答案', () => {
    // 3 下：做對、故意前傾、做對；A 沒數到中間那一下，B 三下都數到、中間那一下報了前傾
    const A = [{ start: 1, end: 3, errors: [] }, { start: 7, end: 9, errors: [] }];
    const B = [{ start: 1.1, end: 3, errors: [] }, { start: 4, end: 6, errors: ['lean'] }, { start: 7, end: 9.1, errors: [] }];
    const rows = matchReps(A, B);
    assert.deepEqual(rows.map(r => [r.a, r.b]), [[0, 0], [null, 1], [1, 2]]);
    const truths = ['good', 'lean', 'good'];
    // A：第 2 列沒數到不算；第 3 列是 A 自己的第 2 下，對「做對」→ 沒事 2
    //   （以前照順序：「前傾」的答案拿去對 A 的第 2 下（其實是第 3 下）→ 漏掉 1，第 3 列才算沒數到）
    assert.deepEqual(errorCounts(truths, repsInRows(rows, A, 'a'), { isTruth }), { counts: { tp: 0, fn: 0, fp: 0, tn: 2 }, used: 2, missing: 1, skipped: 0 });
    assert.deepEqual(errorCounts(truths, repsInRows(rows, B, 'b'), { isTruth }).counts, { tp: 1, fn: 0, fp: 0, tn: 2 });
    // 壞掉的列、索引超出範圍：當作沒數到
    assert.deepEqual(repsInRows([{ a: 5 }, null, { a: -1 }, { a: 'x' }], A, 'a'), [null, null, null, null]);
    assert.deepEqual(repsInRows(null, A, 'a'), []);
});
