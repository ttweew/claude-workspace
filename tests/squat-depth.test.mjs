// 深蹲蹲多深的試算（tools/squat-depth.mjs，12/22；12/23 加上大腿）：四分位、門檻、報告的格式；真的資料不在 repo，用小數字核對算法
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spread, within, reportLines, ec3dSet, zenodoSet, alexSet, TRIALS } from '../tools/squat-depth.mjs';
import { quantile } from '../tools/alexgym.mjs';
import { SQUAT, depthOf } from '../js/analysis/squat.js';

test('四分之一、中位數、四分之三：和 ALEX-GYM-1 的報告同一種算法；沒有數字的不算', () => {
    const mins = [100, 50, 60, 70, 80, NaN, undefined, 90];
    assert.deepEqual(spread(mins), { n: 6, p25: 60, median: 80, p75: 90 });
    assert.equal(spread(mins).median, quantile([50, 60, 70, 80, 90, 100], 0.5));
    assert.deepEqual(spread([]), { n: 0, p25: null, median: null, p75: null });
});

test('門檻：剛好等於門檻的也算到位（和網站一樣是「以內」）；現在的那一列就是網站的門檻', () => {
    assert.equal(within([89.9, 90, 90.1, NaN], 90), 2);
    assert.equal(within([], 90), 0);
    const now = TRIALS.filter(t => t.now);
    assert.deepEqual(now.map(t => [t.by, t.limit]), [['level', SQUAT.PARALLEL]]);
    for (const level of [-10, 4.9, 5, 5.1, 40]) assert.equal(within([level], now[0].limit) === 1, depthOf(level) === 'good');
});

test('報告：每一份兩列（夠深、太淺），大腿、膝蓋都寫；門檻試算每一份兩欄，最後加合計', () => {
    const reps = list => list.map(([level, min]) => ({ level, min }));
    const lines = reportLines([
        { name: '甲', deep: { name: '做對', reps: reps([[-8, 50], [2, 60], [7, 95]]) }, shallow: { name: '太淺', reps: reps([[20, 85], [31, 100]]) } },
        { name: '乙', deep: { name: '做對', reps: reps([[5, 65]]) }, shallow: { name: '太淺', reps: [] } }
    ]);
    assert.ok(lines.includes('| 甲 | 做對 | 3 | -8°／2°／7° | 50°／60°／95° |'), lines.join('\n'));
    assert.ok(lines.includes('| 乙 | 太淺 | 0 | —／—／— | —／—／— |'));
    assert.ok(lines.includes('| 膝蓋 90° 以下（12/24 以前） | 2／3 | 1／2 | 1／1 | 0／0 | 3／4 | 1／2 |'));
    assert.ok(lines.includes('| 大腿差 5° 以內（現在） | 2／3 | 0／2 | 1／1 | 0／0 | 3／4 | 0／2 |'));
    assert.equal(lines.filter(l => /^\| (膝蓋|大腿)/.test(l)).length, TRIALS.length);
});

test('資料讀不到、是空的：不當掉，或說清楚哪裡不對', async () => {
    const empty = await ec3dSet([]);
    assert.deepEqual([empty.deep.reps, empty.shallow.reps], [[], []]);
    const none = await zenodoSet('/沒有這個資料夾');
    assert.deepEqual([none.deep.reps, none.shallow.reps], [[], []]);
    await assert.rejects(alexSet('/沒有這個資料夾'));
});
