// 人停下來了嗎（12/23，js/analysis/settled.js）：雙人對戰等兩位站好、影子跟練等你站好都用這個
import test from 'node:test';
import assert from 'node:assert/strict';
import { Settled, SETTLED } from '../js/analysis/settled.js';
import { P } from '../js/skeleton/landmarks.js';

// 一格：屁股在 (x, y)、上身長 len（都是像素），畫面 480×640
const pose = (x, y, len, visible = true) => {
    const landmarks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 })), put = (k, px, py) => { landmarks[P[k]] = { x: px / 480, y: py / 640, visibility: visible ? 0.9 : 0.1 }; };
    for (const [side, dx] of [['LEFT', -15], ['RIGHT', 15]]) {
        put(side + '_HIP', x + dx, y);
        put(side + '_SHOULDER', x + dx, y - len);
    }
    return { landmarks, width: 480, height: 640 };
};
// 每秒 fps 格走 seconds 秒，at(秒) 是那一格的骨架；回傳第一次停下來是第幾秒（沒有是 null）
function first(at, seconds = 3, fps = 15) {
    const settled = new Settled();
    for (let i = 0; i <= seconds * fps; i++) if (settled.update(at(i / fps), i * 1000 / fps)) return i / fps;
    return null;
}

test('站著不動（有一點晃）0.8 秒後算停下來；每秒 6 格的慢手機也一樣', () => {
    const sway = t => pose(240 + 3 * Math.sin(t * 5), 330 + 2 * Math.cos(t * 7), 120);
    for (const fps of [6, 15, 30]) assert.ok(Math.abs(first(sway, 3, fps) - SETTLED.ms / 1000) <= 1 / fps + 1e-9, fps + ' 格：' + first(sway, 3, fps));
});

test('還在走就不算：從旁邊走過去；朝著手機走，位置幾乎不動但是人會變大；停下來 0.8 秒後才算', () => {
    assert.equal(first(t => pose(100 + 60 * t, 330, 120)), null);
    assert.equal(first(t => pose(240, 330, 100 * (1 + 0.3 * t))), null, '走近：變大');
    assert.equal(first(t => pose(240, 330, 120 / (1 + 0.3 * t))), null, '走遠：變小');
    const stop = first(t => pose(100 + 60 * Math.min(t, 1.5), 330, 120), 4);
    assert.ok(stop > 2 && stop < 2.5, '1.5 秒停下來，' + stop + ' 秒才算');
});

test('屁股、肩膀看不到，或沒有人：重新算；reset 也是', () => {
    const settled = new Settled(), still = pose(240, 330, 120);
    for (let t = 0; t <= 1000; t += 50) settled.update(still, t);
    assert.equal(settled.update(still, 1050), true);
    assert.equal(settled.update(null, 1100), false);
    assert.equal(settled.update(still, 1150), false, '剛看到人，還不知道有沒有停');
    for (let t = 1200; t <= 2100; t += 50) settled.update(still, t);
    assert.equal(settled.update(still, 2150), true);
    assert.equal(settled.update(pose(240, 330, 120, false), 2200), false);
    settled.reset();
    assert.equal(settled.update(still, 2250), false);
});
