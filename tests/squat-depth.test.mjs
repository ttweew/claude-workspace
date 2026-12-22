// 深蹲蹲多深的試算（tools/squat-depth.mjs，12/22）：四分位、門檻、報告的格式；真的資料不在 repo，用小數字核對算法
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spread, within, reportLines, ec3dSet, zenodoSet, alexSet } from '../tools/squat-depth.mjs';
import { quantile, DEPTH_TRIALS } from '../tools/alexgym.mjs';

test('四分之一、中位數、四分之三：和 ALEX-GYM-1 的報告同一種算法；沒有數字的不算', () => {
    const mins = [100, 50, 60, 70, 80, NaN, undefined, 90];
    assert.deepEqual(spread(mins), { n: 6, p25: 60, median: 80, p75: 90 });
    assert.equal(spread(mins).median, quantile([50, 60, 70, 80, 90, 100], 0.5));
    assert.deepEqual(spread([]), { n: 0, p25: null, median: null, p75: null });
});

test('門檻：剛好等於門檻的也算到位（和網站一樣是「以下」）', () => {
    assert.equal(within([89.9, 90, 90.1, NaN], 90), 2);
    assert.equal(within([], 90), 0);
});

test('報告：每一份兩列（做對、太淺），門檻試算每一份兩欄', () => {
    const lines = reportLines([
        { name: '甲', deep: { name: '做對', mins: [50, 60, 95] }, shallow: { name: '太淺', mins: [85, 100] } },
        { name: '乙', deep: { name: '做對', mins: [65] }, shallow: { name: '太淺', mins: [] } }
    ]);
    assert.ok(lines.includes('| 甲 | 做對 | 3 | 50° | 60° | 95° |'), lines.join('\n'));
    assert.ok(lines.includes('| 乙 | 太淺 | 0 | — | — | — |'));
    assert.ok(lines.includes('| 90° | 2／3 | 1／2 | 1／1 | 0／0 |'));
    assert.equal(lines.filter(l => /^\| \d+° \|/.test(l)).length, DEPTH_TRIALS.length);
});

test('資料讀不到、是空的：不當掉，或說清楚哪裡不對', async () => {
    const empty = await ec3dSet([]);
    assert.deepEqual([empty.deep.mins, empty.shallow.mins], [[], []]);
    const none = await zenodoSet('/沒有這個資料夾');
    assert.deepEqual([none.deep.mins, none.shallow.mins], [[], []]);
    await assert.rejects(alexSet('/沒有這個資料夾'));
});
