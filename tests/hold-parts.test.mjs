// 棒式做完，哪幾段算這一次（12/28，js/analysis/hold-parts.js）：準備、起身不算；一直線只是經過的，要看他真正撐著的那一段
import test from 'node:test';
import assert from 'node:assert/strict';
import { holdParts } from '../js/analysis/hold-parts.js';
import { HOLD_WAIT_MS, FORM_HOLD } from '../js/analysis/form.js';

const SOON = FORM_HOLD.showMs, LATE = HOLD_WAIT_MS;   // 撐好的那一段錯 0.4 秒就算；沒有一直線的那一段要一直錯 2.5 秒（和畫面上的紅字一樣）
// 一段一段：'直' 一直線、'歪' 撐著但沒有一直線、'站' 沒有撐著；fps 每秒幾格
const make = (steps, fps = 20) => {
    const frames = [];
    for (const [kind, sec] of steps) for (let i = 0; i < Math.round(sec * fps); i++) {
        frames.push({ t: frames.length * 1000 / fps, up: kind !== '站', straight: kind === '直' });
    }
    return frames;
};
// 算到的是第幾秒到第幾秒、錯多久才算
const parts = (steps, fps) => {
    const frames = make(steps, fps), sec = i => Math.round(frames[i].t / 100) / 10;
    return holdParts(frames).map(p => [sec(p.from), sec(p.to), p.holdMs]);
};

test('做對的：準備、起身不算', () => {
    assert.deepEqual(parts([['歪', 2], ['直', 10], ['歪', 2], ['站', 3]]), [[2, 12, SOON]]);
    assert.deepEqual(parts([['歪', 6], ['直', 10], ['歪', 5]]), [[6, 16, SOON]], '準備 6 秒、起身 5 秒，還是比撐的 10 秒短');
    assert.deepEqual(parts([['直', 10]]), [[0, 10, SOON]]);
    assert.deepEqual(parts([['直', .3], ['歪', 1], ['直', 10], ['歪', 1], ['直', .3]]), [[1.3, 11.3, SOON]], '撐起來先經過一直線、再調整屁股：調整的那 1 秒也是準備');
});

test('撐好了，中間跑掉又回來：都算', () => {
    assert.deepEqual(parts([['直', 5], ['歪', 3], ['直', 5], ['歪', 2]]), [[0, 13, SOON]]);
    assert.deepEqual(parts([['直', 5], ['站', 2], ['直', 5]]), [[0, 12, SOON]]);
});

test('一直線只是經過：看他真正撐著的那一段', () => {
    assert.deepEqual(parts([['直', .1], ['歪', 10]]), [[.1, 10.1, LATE]], '之後一直翹著');
    assert.deepEqual(parts([['歪', 10], ['直', .2], ['站', 3]]), [[0, 10, LATE]], '放下來時才經過一直線');
    assert.deepEqual(parts([['歪', 1], ['直', .2], ['歪', 10], ['直', .2], ['歪', 3], ['站', 3]]), [[1.2, 11.2, LATE]], '準備、起身在另外兩段：不算');
    assert.deepEqual(parts([['直', 3], ['歪', 8]]), [[0, 3, SOON], [3, 11, LATE]], '先撐好 3 秒，之後翹了 8 秒：兩段都看');
});

test('一直沒有一直線：全部都看；一下直、一下歪：第一次到最後一次一直線', () => {
    assert.deepEqual(parts([['歪', 10]]), [[0, 10, LATE]]);
    assert.deepEqual(parts(Array.from({ length: 12 }, (_, i) => [i % 2 ? '直' : '歪', .6])), [[.6, 7.2, SOON]]);
    assert.deepEqual(parts([['歪', 2]]), [[0, 2, SOON]]);
    assert.deepEqual(holdParts([]), []);
    assert.deepEqual(holdParts([{ t: 5, up: true, straight: true }]), [{ from: 0, to: 0, holdMs: SOON }]);
});

test('手機慢（每秒 2 格）也一樣；偵測跳一格不算跑掉', () => {
    assert.deepEqual(parts([['歪', 2], ['直', 10], ['歪', 2]], 2), [[2, 11.5, SOON]]);
    const steps = [['歪', 2], ['直', 10], ['歪', 2]], frames = make(steps);
    for (let i = 45; i < 235; i += 15) frames[i].straight = false;   // 每 0.75 秒跳一格：每一段一直線都不到 1 秒
    assert.deepEqual(holdParts(frames), holdParts(make(steps)));
});
