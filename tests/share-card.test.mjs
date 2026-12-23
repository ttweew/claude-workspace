// 成績圖卡要寫什麼（12/22，js/analysis/share-card.js）、圖怎麼送出去（js/ui/share-dialog.js 的 sendMethod）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardPlan, bestRep, cardFileName } from '../js/analysis/share-card.js';
import { depthHeight, goodHeight, DEPTH_BAR } from '../js/analysis/rep-series.js';
import { thighOf } from './helpers.mjs';
import { sendMethod } from '../js/ui/share-dialog.js';

const DAY = new Date(2026, 11, 22, 18, 30).getTime();
const squat = (count, extra = {}) => ({ workout: 'squat', date: DAY, count, good: count, close: 0, shallow: 0, tempo: 2.3, minutes: 1, ...extra });
const reps = mins => mins.map(min => ({ min, level: thighOf(min), errors: [] }));   // min：膝蓋幾度，大腿照真人的比例

test('圖上的數字和成績單一樣；日期、檔名照裝置的日期', () => {
    const plan = cardPlan({ s: squat(3, { good: 2, close: 1 }), marks: 'ggc', score: 85, items: reps([60, 64, 88]), scores: [92, 90, 60] });
    assert.deepEqual([plan.title, plan.date, plan.big, plan.caption, cardFileName(plan)], ['深蹲', '2026.12.22', { value: '3', unit: '下' }, '每一下蹲多深', '深蹲_20261222.png']);
    assert.deepEqual(plan.foot.map(t => t.label + ' ' + t.value), ['AI 評分 85', '蹲到位 2／3', '每一下 2.3 秒']);
    assert.deepEqual(plan.bars.map(b => b.mark).join(''), 'ggc');
    assert.ok(plan.bars[0].height > plan.bars[2].height, '蹲得深的比較高');
});

test('進步才寫，退步、第一次不寫', () => {
    const note = (count, last) => cardPlan({ s: squat(count), marks: 'g'.repeat(count), items: reps(Array(count).fill(85)), earlier: last ? [squat(last, { date: DAY - 1e8 })] : [] }).note;
    assert.deepEqual([note(10, 8), note(8, 10), note(8, 0)], ['比上次多 2 下', '', '']);
});

test('骨架挑做對的裡面最好的一下：先看分數、沒有分數看最低的；都沒做對就不挑（圖上畫標準動作）', () => {
    const items = reps([92, 80, 85, 70]);
    assert.equal(bestRep('ggcg', items, [95, 90, 99, 60]), 0, '分數最高的 99 分那下沒做對，不挑');
    assert.equal(bestRep('gggc', items), 1);
    assert.equal(bestRep('cccc', items), -1);
    assert.equal(bestRep('gg', [{ front: true }, { min: 88 }]), 1);
});

test('沒有每一下的深度就不畫長條：棒式、正面數的、以前的紀錄（只有總結）；對不起來的也不畫', () => {
    const none = x => { const p = cardPlan(x); return [p.bars.length, p.caption, p.best]; };
    const plank = { workout: 'plank', date: DAY, count: 1, best: 65.4, total: 65.4, minutes: 1 };
    assert.deepEqual(none({ s: plank, marks: 'g', score: 90, items: [{ seconds: 65.4 }] }), [0, '', -1]);
    assert.deepEqual(cardPlan({ s: plank, marks: 'g' }).big, { value: '1:05', unit: '' });
    assert.deepEqual(none({ s: squat(2, { good: 0, front: 2 }), marks: 'ff', items: [{ front: true }, { front: true }] }), [0, '', -1]);
    assert.deepEqual(none({ s: squat(3), marks: 'ggg', items: [] }), [0, '', -1]);
    assert.deepEqual(none({ s: squat(3), marks: null, items: reps([80, 80, 80]) }), [0, '', -1]);
});

test('長條的高度：站直是最矮、60 度以下是滿的、正面數的和壞掉的畫最矮；深蹲看大腿離水平幾度', () => {
    assert.deepEqual([150, 60, 30, 105].map(min => depthHeight('lunge', { min })), [DEPTH_BAR.least, 1, 1, 0.5]);
    const { low, high } = DEPTH_BAR.thigh;
    assert.deepEqual([high, 90, low, -60, (low + high) / 2].map(level => depthHeight('squat', { min: 80, level })), [DEPTH_BAR.least, DEPTH_BAR.least, 1, 1, 0.5]);
    for (const id of ['squat', 'pushup']) assert.deepEqual([null, {}, { min: NaN, level: NaN }, { min: 80, level: 3, front: true }].map(r => depthHeight(id, r)), Array(4).fill(DEPTH_BAR.least));
    // 「到位」那條線：長條剛好碰到線就是到位
    assert.equal(goodHeight('squat'), depthHeight('squat', { min: 100, level: 5 }));
    assert.equal(goodHeight('pushup'), depthHeight('pushup', { min: 95 }));
});

test('圖怎麼送：手機用系統分享選單，電腦複製比較快，都不行就只能存檔', () => {
    const share = { share() {}, canShare: d => !!d.files }, copy = { clipboard: { write() {} } }, Item = class {};
    const how = (nav, phone, item = Item) => sendMethod({}, { nav, phone, Item: item });
    assert.equal(how({ ...share, ...copy }, true), 'send');
    assert.equal(how({ ...share, ...copy }, false), 'copy');
    assert.equal(how(share, false), 'send');
    assert.equal(how({ share() {}, canShare: () => false, ...copy }, true), 'copy');
    assert.equal(how({ share() {}, canShare: () => { throw new Error('x'); } }, true), null);
    assert.equal(how(copy, false, null), null, '有剪貼簿但不能放圖片');
    assert.equal(how({}, true), null);
});
