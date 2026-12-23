// 弓箭步左右比一比（12/24，js/analysis/sides.js）：模擬的人（tests/person.mjs）左腳在前、右腳在前故意蹲得不一樣深，走真的 AI 後處理和計次
import test from 'node:test';
import assert from 'node:assert/strict';
import { SideMeter, sidesOf, savedSides, compareSides, sidesLine, shortSides, leadName } from '../js/analysis/sides.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { repSeries } from '../js/analysis/rep-series.js';
import { summarize, validSession } from '../js/analysis/session.js';
import { coachFacts, topFix } from '../js/analysis/coach.js';
import { coachPrompt } from '../js/cloud/ai-coach.js';
import { film, lunge, PHONES, squat } from './person.mjs';

const ease = u => u * u * (3 - 2 * u);
// 左右輪流各 4 下；left、right：蹲到底時屁股往下幾公尺
function steps(left, right, where, yaw) {
    const at = p => ({ pose: lunge(p), x: 0, z: 2.8, yaw });
    const one = (front, drop) => [[0.9, u => at({ u: ease(u), front, drop })], [0.9, u => at({ u: 1 - ease(u), front, drop })], [0.5, () => at({ u: 0, front })]];
    const { frames } = film([[2.5, () => at({ u: 0 })], ...[1, 2, 3, 4].flatMap(() => [...one('LEFT', left), ...one('RIGHT', right)]), [0.8, () => at({ u: 0 })]], PHONES[where], { workout: 'lunge' });
    const pipeline = new PosePipeline(), tracker = new WorkoutTracker('lunge');
    for (const f of frames) tracker.update(pipeline.process(f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x, y, z, visibility })), f.t, 480, 640), f.t);
    return tracker.items;
}

test('左右真的不一樣深：手機四種高度、側面到面對手機，都量得出差多少、哪一邊淺', () => {
    for (const where of Object.keys(PHONES)) for (const yaw of [0, 25, 90]) {
        for (const [left, right] of [[0.33, 0.33], [0.33, 0.24], [0.21, 0.33]]) {
            const at = where + '、轉 ' + yaw + '、' + left + '／' + right, items = steps(left, right, where, yaw);
            assert.equal(items.length, 8, at);
            assert.deepEqual(items.map(r => r.lead), Array(4).fill(['LEFT', 'RIGHT']).flat(), at);
            const got = compareSides(sidesOf(items)), real = Math.min(left, right) / Math.max(left, right) * 100;
            assert.ok(Math.abs(got.ratio - real) <= 5, at + '：量到 ' + got.ratio + '%、真的 ' + Math.round(real) + '%');
            assert.equal(got.shallow, left === right ? null : left < right ? 'LEFT' : 'RIGHT', at);
        }
    }
});

test('只有弓箭步記；看不出哪隻腳在前、不到 3 下的不比', () => {
    const { frames } = film([[2.5, () => ({ pose: squat(), x: 0, z: 2.6, yaw: 0 })], [1, u => ({ pose: squat({ knee: 174 - 100 * ease(u) }), x: 0, z: 2.6, yaw: 0 })], [1, u => ({ pose: squat({ knee: 74 + 100 * ease(u) }), x: 0, z: 2.6, yaw: 0 })], [0.6, () => ({ pose: squat(), x: 0, z: 2.6, yaw: 0 })]], PHONES.桌上, { workout: 'squat' });
    const pipeline = new PosePipeline(), tracker = new WorkoutTracker('squat');
    for (const f of frames) tracker.update(pipeline.process(f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x, y, z, visibility })), f.t, 480, 640), f.t);
    assert.deepEqual([tracker.items.length, 'lead' in tracker.items[0], tracker.sides.track.length], [1, false, 0]);
    const r = (lead, drop) => ({ lead, drop });
    assert.equal(sidesOf([r('LEFT', 50), r('LEFT', 50), r('LEFT', 50), r('RIGHT', 50), r('RIGHT', 50)]), null, '右腳在前只有 2 下');
    assert.equal(sidesOf([r(null, 50), r('LEFT', NaN), r('RIGHT', 0)]), null);
    assert.equal(new SideMeter('lunge').take({ start: 1, end: 2 }, 0.4), null, '沒有曲線');
    assert.deepEqual([leadName({ lead: 'LEFT' }), leadName({ lead: 'constructor' }), leadName({}), leadName(null)], ['左腳', null, null, null]);
});

test('總結存一份、寫成一句；差兩成以上教練才說；給 Gemini 的字；以前的、被改過的紀錄不寫', () => {
    const rep = (n, lead, drop) => ({ n, start: n * 4, bottom: n * 4 + 1, end: n * 4 + 2, min: 90, depth: 'good', errors: [], similarity: 90, sway: 2, lead, drop });
    const set = (l, r) => [1, 2, 3, 4, 5, 6].map(n => rep(n, n % 2 ? 'LEFT' : 'RIGHT', n % 2 ? l : r));
    const s = summarize('lunge', set(58, 42), 0, 60000), facts = coachFacts(s, repSeries('lunge', set(58, 42)));
    assert.deepEqual(s.sides, { left: { n: 3, drop: 58 }, right: { n: 3, drop: 42 } });
    assert.ok(validSession(s));
    assert.equal(sidesLine(s.sides), '左右比一比：左腳在前 3 下，屁股往下腿長的 58%；右腳在前 3 下，屁股往下腿長的 42%。右腳在前比較淺，只有左腳的 72%');
    assert.equal(shortSides(s.sides), '右腳比較淺');
    assert.deepEqual([topFix(facts).title, topFix(facts).why], ['右腳在前時，再低一點', '右腳在前只蹲到左腳的 72%。後膝往地面放，兩邊一樣深。']);
    assert.match(coachPrompt(facts), /"屁股往下腿長的幾 %":\{"左腳在前":58,"右腳在前":42,"左右":"不一樣深"\}/);
    const even = summarize('lunge', set(58, 50), 0, 60000);
    assert.equal(shortSides(even.sides), '差不多');
    assert.match(sidesLine(even.sides), /。差不多$/);
    assert.notEqual(topFix(coachFacts(even, repSeries('lunge', set(58, 50)))).title, '右腳在前時，再低一點');
    assert.deepEqual(repSeries('lunge', set(58, 50)).reps.slice(0, 2).map(r => [r.lead, r.drop]), [['左腳', 58], ['右腳', 50]]);
    assert.equal(shortSides(null), null);
    for (const sides of [undefined, null, 'x', {}, { left: { n: 3, drop: 58 } }, { left: { n: 3, drop: 58 }, right: { n: 'x', drop: 1 } }, { left: { n: 3, drop: 1e9 }, right: { n: 3, drop: 5 } }]) {
        assert.equal(savedSides({ ...s, sides }), null);
        assert.ok(validSession({ ...s, sides }), '以前的紀錄還在');
    }
});
