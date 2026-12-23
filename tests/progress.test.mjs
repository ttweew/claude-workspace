// 進步要大過誤差才說進步（12/24，js/analysis/progress.js）
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOISE, changed, rateChanged } from '../js/analysis/progress.js';
import { growthSeries, growthLine } from '../js/analysis/growth.js';

test('分數、相似度：差夠多才算；剛好等於也算', () => {
    assert.deepEqual([changed('score', 60, 60 + NOISE.score), changed('score', 60, 59 + NOISE.score), changed('score', 90, 70)], [true, false, true]);
    assert.deepEqual([changed('similarity', 80, 80 + NOISE.similarity), changed('similarity', 80, 90)], [true, false]);
});

test('比例：下數越多，要差的越少；一樣、沒有資料不算', () => {
    const r = (k, n) => ({ k, n });
    assert.equal(rateChanged(r(5, 10), r(9, 10)), false, '10 下對 10 下，差四成還不算');
    assert.equal(rateChanged(r(5, 10), r(10, 10)), true);
    assert.equal(rateChanged(r(25, 50), r(36, 50)), true, '50 下對 50 下，差兩成多就算');
    assert.equal(rateChanged(r(36, 50), r(25, 50)), true, '退步也一樣');
    assert.equal(rateChanged(r(1, 2), r(3, 3)), false, '兩三下差五成不算');
    for (const [a, b] of [[r(5, 10), r(5, 10)], [r(10, 10), r(8, 8)], [r(0, 5), r(0, 9)], [r(0, 0), r(5, 5)], [r(5, 5), r(0, 0)]]) assert.equal(rateChanged(a, b), false);
});

// 一次運動：count 下裡 good 下到位、clean 下沒有錯誤
const day = d => new Date(2027, 0, d, 20).getTime();
const lunge = (d, count, good, extra = {}) => ({ workout: 'lunge', date: day(d), minutes: 1, count, good, close: count - good, shallow: 0, clean: good, errors: {}, best: 90, average: 95, tempo: 2, similarity: 80, ...extra });

test('成長曲線的那一句：第一天到最後一天的差距大過誤差才說進步；次數不用說', () => {
    const line = (list, metric) => growthLine(growthSeries(list, 'lunge', metric));
    assert.match(line([lunge(1, 10, 5), lunge(5, 10, 8)], 'good'), /。第一天和最後一天的差距還在誤差裡，先不算進步或退步$/);
    assert.match(line([lunge(1, 10, 3), lunge(5, 10, 9)], 'good'), /。進步大過誤差，是真的$/);
    assert.match(line([lunge(1, 10, 9), lunge(5, 10, 3)], 'clean'), /。退步大過誤差$/);
    // 同一天做好幾組：加起來算
    assert.match(line([lunge(1, 10, 5), lunge(1, 10, 5), lunge(1, 10, 5), lunge(5, 10, 8), lunge(5, 10, 8), lunge(5, 10, 9)], 'good'), /是真的$/);
    assert.match(line([lunge(1, 10, 5), lunge(5, 10, 5, { similarity: 86 })], 'similarity'), /還在誤差裡/);
    assert.match(line([lunge(1, 10, 5), lunge(5, 10, 5, { similarity: 95 })], 'similarity'), /是真的$/);
    for (const text of [line([lunge(1, 10, 5), lunge(5, 12, 8)], 'count'), line([lunge(1, 10, 5), lunge(5, 10, 5)], 'good'), line([lunge(1, 10, 5)], 'good')]) assert.ok(!text.includes('誤差'), text);
    // 深蹲跨過 12/24 變嚴的那一天：前後不能直接比，不說進步或退步
    const squat = (d, m, good) => ({ ...lunge(1, 10, good), workout: 'squat', date: new Date(2026, m, d, 20).getTime() });
    const over = growthLine(growthSeries([squat(20, 11, 10), squat(28, 11, 2)], 'squat', 'good'));
    assert.ok(over.includes('前後不能直接比') && !over.includes('誤差'), over);
});
