// 兩個模型對照（js/analysis/model-compare.js，11/21）：角度差、次數、每一下最低角度的配對、錯誤統計
//   12/5：每一下照時間配對（matchReps）：中間漏數、多數一下，後面不會對錯；時間壞掉的不配、不出錯
import test from 'node:test';
import assert from 'node:assert/strict';
import { angleDiff, resultSummary, compareResults, jointsFor, MAIN_JOINTS, matchReps, overlapRatio, OVERLAP_MIN } from '../js/analysis/model-compare.js';
import { ANGLE_KEYS, analyzeRecording } from '../js/data/replay-core.js';
import { demoLandmarks } from './helpers.mjs';

const A = ANGLE_KEYS.length;
// 假的重播結果：n 格，每格的角度用 fn(i, key) 給（NaN 是算不出來），present 預設都有人
function fake(n, fn, { present = () => 1, reps = [] } = {}) {
    const r = { n, present: new Uint8Array(n), angles: new Float32Array(n * A).fill(NaN), reps };
    for (let i = 0; i < n; i++) {
        r.present[i] = present(i);
        ANGLE_KEYS.forEach((k, j) => { r.angles[i * A + j] = fn(i, k); });
    }
    return r;
}

test('每個動作看的關節：左右各一；不認得的動作看自由模式的', () => {
    assert.deepEqual(jointsFor('squat'), ['LEFT_KNEE', 'RIGHT_KNEE', 'LEFT_HIP', 'RIGHT_HIP']);
    assert.deepEqual(jointsFor('pushup'), ['LEFT_ELBOW', 'RIGHT_ELBOW', 'LEFT_HIP', 'RIGHT_HIP']);
    for (const bad of ['constructor', '__proto__', '', undefined]) assert.deepEqual(jointsFor(bad), jointsFor('free'), String(bad));
    for (const keys of Object.values(MAIN_JOINTS)) for (const p of keys) assert.ok(ANGLE_KEYS.includes('LEFT_' + p), p);
});

test('角度差：只比兩邊都有人、都算得出來的格子；平均差有正負、絕對差、9 成、最大', () => {
    const a = fake(10, (i, k) => (k === 'LEFT_KNEE' ? 100 + i : NaN));
    // B 比 A 小 5°；第 3 格 B 沒有人、第 4 格 B 的角度算不出來
    const b = fake(10, (i, k) => (k === 'LEFT_KNEE' ? (i === 4 ? NaN : 95 + i) : NaN), { present: i => (i === 3 ? 0 : 1) });
    const d = angleDiff(a, b, 'LEFT_KNEE');
    assert.equal(d.frames, 8);
    assert.equal(d.mean, 5);
    assert.equal(d.meanAbs, 5);
    assert.equal(d.p90, 5);
    assert.equal(d.max, 5);
    // 一正一負：平均差 0、絕對差 10
    const c = fake(2, (i, k) => (k === 'LEFT_KNEE' ? (i ? 90 : 110) : NaN));
    const e = fake(2, (i, k) => (k === 'LEFT_KNEE' ? 100 : NaN));
    assert.deepEqual(angleDiff(c, e, 'LEFT_KNEE'), { key: 'LEFT_KNEE', frames: 2, mean: 0, meanAbs: 10, p90: 10, max: 10 });
    // 沒得比：0 格、其他是 null；不認得的角度、沒有結果也一樣
    assert.deepEqual(angleDiff(a, b, 'RIGHT_KNEE'), { key: 'RIGHT_KNEE', frames: 0, mean: null, meanAbs: null, p90: null, max: null });
    assert.equal(angleDiff(a, b, 'constructor').frames, 0);
    assert.equal(angleDiff(null, b, 'LEFT_KNEE').frames, 0);
});

test('一個模型的整理：找到人的比例、幾下、每一下最低角度、每種錯誤幾下（被改過的錯誤代號不算）', () => {
    const r = fake(4, () => 90, {
        present: i => (i < 3 ? 1 : 0),
        reps: [{ min: 85.4, errors: ['lean'] }, { min: 92.6, errors: ['lean', 'heel'] }, { min: NaN, errors: [3, null] }, { min: 70 }, { min: null, errors: [], front: true }]
    });
    const s = resultSummary(r);
    assert.equal(s.frames, 4);
    assert.equal(s.seen, 75);
    assert.equal(s.reps, 5);
    assert.deepEqual(s.mins, [85, 93, null, 70, null]);
    assert.deepEqual(s.fronts, [false, false, false, false, true], '正面數的那一下（12/14）');
    assert.deepEqual(s.errors, { lean: 2, heel: 1 });
    // 'constructor' 這種名字當錯誤代號：照樣只是一個名字（不會查到內建的東西）
    assert.deepEqual(resultSummary(fake(1, () => 0, { reps: [{ min: 1, errors: ['constructor', 'constructor'] }] })).errors, { constructor: 2 });
    assert.deepEqual(resultSummary(null), { frames: 0, seen: 0, reps: 0, mins: [], seconds: [], fronts: [], errors: {} });
});

test('兩個模型並排：每一下照時間配對，B 中間漏數一下，後面不會對錯', () => {
    // A 數到 3 下；B 漏了第 2 下（1～3 秒、4～6 秒、7～9 秒；B 的時間差零點幾秒）
    const a = fake(3, () => 90, { reps: [{ start: 1, end: 3, min: 80 }, { start: 4, end: 6, min: 90 }, { start: 7, end: 9, min: 100 }] });
    const b = fake(3, () => 85, { reps: [{ start: 1.2, end: 3.1, min: 70 }, { start: 6.9, end: 9.2, min: 95 }] });
    const c = compareResults(a, b, 'squat');
    assert.equal(c.sameReps, false);
    // 以前照順序：A 的第 2 下（90°）對到 B 的第 2 下（其實是第 3 下，95°），差 −5°；現在第 2 下寫 B 沒數到
    assert.deepEqual(c.pairs, [
        { a: 0, b: 0, t: 1, diff: 10 },
        { a: 1, b: null, t: 4, diff: null },
        { a: 2, b: 1, t: 6.9, diff: 5 }
    ]);
    assert.equal(c.joints.length, 4);
    assert.equal(c.joints[0].key, 'LEFT_KNEE');
    assert.equal(c.joints[0].mean, 5);
});

test('真的重播算法：同一串骨架給兩個模型，結果一模一樣（差 0、次數一樣）', async () => {
    const frames = [];
    for (let k = 0; k < 3; k++) {
        for (let i = 0; i <= 60; i++) frames.push(demoLandmarks('squat', i <= 30 ? i / 30 : (60 - i) / 30));
        for (let i = 0; i < 30; i++) frames.push(demoLandmarks('squat', 0));
    }
    const parsed = { meta: { workout: 'squat' }, frames: frames.map((lm, i) => ({ t: i * 1000 / 30, raw: lm, world: null })) };
    const ra = await analyzeRecording(parsed, 640, 480, { workout: 'squat' });
    const rb = await analyzeRecording(parsed, 640, 480, { workout: 'squat' });
    const c = compareResults(ra, rb, 'squat');
    assert.equal(c.a.reps, 3);
    assert.equal(c.sameReps, true);
    assert.deepEqual(c.pairs.map(p => [p.a, p.b, p.diff]), [[0, 0, 0], [1, 1, 0], [2, 2, 0]]);
    // 時間是這一下開始的秒數，照順序變大
    assert.ok(c.pairs.every((p, k) => Number.isFinite(p.t) && (k === 0 || p.t > c.pairs[k - 1].t)));
    for (const j of c.joints) if (j.frames) assert.equal(j.meanAbs, 0, j.key);
});

test('照時間配對：重疊比例、多數一下、邊界差一點、兩邊交錯、時間壞掉的', () => {
    const r = (start, end) => ({ start, end });
    // 重疊比例：重疊的秒數 ÷ 短的那一下；只碰到邊是 0；一瞬間的一下落在裡面算 1
    assert.equal(overlapRatio(r(1, 3), r(2, 4)), 0.5);
    assert.equal(overlapRatio(r(1, 3), r(1.5, 2.5)), 1);
    assert.equal(overlapRatio(r(1, 3), r(3, 5)), 0);
    assert.equal(overlapRatio(r(1, 3), r(2, 2)), 1);
    assert.equal(overlapRatio(r(1, 3), { start: 'x', end: 2 }), 0);
    assert.equal(OVERLAP_MIN, 0.5);
    // 一樣的時間：一對一
    assert.deepEqual(matchReps([r(1, 3), r(4, 6)], [r(1, 3), r(4, 6)]).map(x => [x.a, x.b]), [[0, 0], [1, 1]]);
    // 兩個模型的邊界差 0.4 秒（A 的第 1 下和 B 的第 2 下只碰到 0.4 秒，不到一半）：照樣一對一
    assert.deepEqual(matchReps([r(1, 3), r(3, 5)], [r(1.4, 3.4), r(3.4, 5.4)]).map(x => [x.a, x.b]), [[0, 0], [1, 1]]);
    // B 多數了一下（中間 3.2～3.6 秒的小動作）：自己一列，A 寫沒數到
    assert.deepEqual(matchReps([r(1, 3), r(4, 6)], [r(1, 3), r(3.2, 3.6), r(4, 6)]).map(x => [x.a, x.b, x.t]),
        [[0, 0, 1], [null, 1, 3.2], [1, 2, 4]]);
    // 兩邊各漏一下、交錯：照時間排（A 只有的 2 秒在 B 只有的 5 秒前面）
    assert.deepEqual(matchReps([r(2, 3), r(8, 9)], [r(5, 6), r(8, 9)]).map(x => [x.a, x.b, x.t]),
        [[0, null, 2], [null, 0, 5], [1, 1, 8]]);
    // 重疊不到一半：不算同一下，兩列
    assert.deepEqual(matchReps([r(0, 2)], [r(1.5, 3.5)]).map(x => [x.a, x.b]), [[0, null], [null, 0]]);
    // 時間壞掉的（被改過、很舊的資料）：不配、排最後、不出錯
    assert.deepEqual(matchReps([r(1, 3), { start: NaN, end: 2 }], [r(1, 3)]).map(x => [x.a, x.b, x.t]), [[0, 0, 1], [1, null, null]]);
    assert.deepEqual(matchReps(null, undefined), []);
    assert.deepEqual(matchReps([null], [r(1, 2)]).map(x => [x.a, x.b]), [[null, 0], [0, null]]);
});
