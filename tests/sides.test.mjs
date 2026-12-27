// 弓箭步左右比一比（12/24，js/analysis/sides.js）：模擬的人（tests/person.mjs）左腳在前、右腳在前故意蹲得不一樣深，走真的 AI 後處理和計次
import test from 'node:test';
import assert from 'node:assert/strict';
import { SideMeter, leadBy, sidesOf, savedSides, compareSides, sidesLine, shortSides, leadName } from '../js/analysis/sides.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { repSeries } from '../js/analysis/rep-series.js';
import { summarize, validSession } from '../js/analysis/session.js';
import { coachFacts, topFix } from '../js/analysis/coach.js';
import { coachPrompt } from '../js/cloud/ai-coach.js';
import { film, lunge, PHONES, squat } from './person.mjs';

const ease = u => u * u * (3 - 2 * u);
// 左右輪流各 4 下；left、right：蹲到底時屁股往下幾公尺；low：要太淺、沒有算的那幾下
function steps(left, right, where, yaw, low = false) {
    const at = p => ({ pose: lunge(p), x: 0, z: 2.8, yaw });
    const one = (front, drop) => [[0.9, u => at({ u: ease(u), front, drop })], [0.9, u => at({ u: 1 - ease(u), front, drop })], [0.5, () => at({ u: 0, front })]];
    const { frames } = film([[2.5, () => at({ u: 0 })], ...[1, 2, 3, 4].flatMap(() => [...one('LEFT', left), ...one('RIGHT', right)]), [0.8, () => at({ u: 0 })]], PHONES[where], { workout: 'lunge' });
    const pipeline = new PosePipeline(), tracker = new WorkoutTracker('lunge');
    for (const f of frames) tracker.update(pipeline.process(f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x, y, z, visibility })), f.t, 480, 640), f.t);
    return low ? tracker.counter.misses : tracker.items;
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

// 12/27：以前只看腳踝，背對手機、手機放地上或椅子上時左右整個講反；真人有一半的組看不出哪隻腳在前
test('哪隻腳在前：從八個方向拍、手機四種高度都對；膝蓋、腳踝有一個看不出來時看另一個', () => {
    for (const where of Object.keys(PHONES)) for (const yaw of [0, 45, 90, 135, 180, 225, 270, 315]) {
        assert.deepEqual(steps(0.33, 0.33, where, yaw).map(r => r.lead), Array(4).fill(['LEFT', 'RIGHT']).flat(), where + '、轉 ' + yaw);
    }
    // 只放要看的六個點。view：從哪邊拍；facing：側面時臉朝畫面右邊是 1
    const pose = ({ knees = [0.7, 0.7], feet = [0.9, 0.9], x = [0.5, 0.5], view = 'front', facing = null, turned = 1 }) => {
        const landmarks = [];
        Object.assign(landmarks, { 11: { x: 0.5 + 0.1 * turned, y: 0.3 }, 12: { x: 0.5 - 0.1 * turned, y: 0.3 }, 25: { x: 0.5, y: knees[0] }, 26: { x: 0.5, y: knees[1] }, 27: { x: x[0], y: feet[0] }, 28: { x: x[1], y: feet[1] } });
        return { landmarks, view: { view, facing }, width: 480, height: 640 };
    };
    const lead = p => { const v = leadBy(pose(p), 0.4); return v > 0.05 ? '左' : v < -0.05 ? '右' : '看不出來'; };
    assert.equal(lead({}), '看不出來');
    assert.deepEqual([lead({ knees: [0.7, 0.85] }), lead({ knees: [0.85, 0.7] })], ['左', '右'], '手機放地上，兩隻腳一樣高：看哪邊的膝蓋比較高');
    assert.deepEqual([lead({ feet: [0.95, 0.85] }), lead({ feet: [0.95, 0.85], turned: -1 })], ['左', '右'], '面對手機，前腳比較低；背對的時候反過來');
    assert.deepEqual([lead({ x: [0.7, 0.4], view: 'side', facing: 1 }), lead({ x: [0.7, 0.4], view: 'side', facing: -1 })], ['左', '右'], '側面：面向的那一邊是前面');
    assert.equal(leadBy({ ...pose({}), landmarks: [] }, 0.4), null, '看不到腿');
    assert.equal(leadBy(pose({}), 0), null, '不知道腿多長');
});

// 動作體檢用（12/27）：有一隻腳特別弱的人，弱的那幾下常常太淺、沒有算
test('太淺、沒有算的那幾下，也量得出哪隻腳、多深', () => {
    // 蹲幾公尺：沒算、又看得出有做的範圍，側面 0.065～0.075、面對手機 0.075～0.09，各取中間
    for (const where of ['椅子上', '桌上']) for (const [yaw, drop] of [[0, 0.07], [90, 0.083]]) {
        const at = where + '、轉 ' + yaw, low = steps(drop, drop, where, yaw, true);
        assert.deepEqual([steps(drop, drop, where, yaw).length, low.map(r => r.lead)], [0, Array(4).fill(['LEFT', 'RIGHT']).flat()], at);
        assert.ok(low.every(r => r.drop >= 9 && r.drop <= 15), at + '：' + low.map(r => r.drop).join('、'));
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
    assert.deepEqual(sidesOf([r('LEFT', 50), r('LEFT', 52), r('RIGHT', 40), r('RIGHT', 44)], 2), { left: { n: 2, drop: 51 }, right: { n: 2, drop: 42 } }, '動作體檢只要各 2 下');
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
