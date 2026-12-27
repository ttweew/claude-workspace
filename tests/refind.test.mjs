// AI 的骨架亂掉、好不回來時叫它重新找人（12/27，js/ai/refind.js）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REFIND, Refind, clearness } from '../js/ai/refind.js';

const FPS = 30;
// 每個點多清楚：legs、arms 是 [左, 右]，其他點 0.9
const body = ({ legs = [0.9, 0.9], arms = [0.9, 0.9] } = {}) => Array.from({ length: 33 }, (_, i) => ({ x: 0.5, y: 0.5, z: 0,
    visibility: [25, 27].includes(i) ? legs[0] : [26, 28].includes(i) ? legs[1] : [13, 15].includes(i) ? arms[0] : [14, 16].includes(i) ? arms[1] : 0.9 }));
// GHOST：亂掉的骨架（腿看不清楚）；REAL：側面站著的人，遠的那一側被擋住
const GHOST = body({ legs: [0.45, 0.5], arms: [0.75, 0.7] }), REAL = body({ legs: [0.88, 0.3], arms: [0.8, 0.2] });
// 播幾秒，回傳在第幾秒叫 AI 重新找
function play(parts, workout = 'squat', refind = new Refind()) {
    const at = [];
    let i = 0;
    for (const [seconds, landmarks] of parts) for (let n = 0; n < seconds * FPS; n++, i++) if (refind.take(landmarks, i * 1000 / FPS, workout)) at.push(Math.round(i / FPS * 10) / 10);
    return at;
}

test('看哪些關節：深蹲、弓箭步看腿，伏地挺身看手；側面時挑清楚的那一邊；其他動作手腳都看不清楚才算', () => {
    assert.equal(clearness(REAL, 'squat'), 0.88);
    assert.equal(clearness(REAL, 'pushup'), 0.8);
    assert.equal(clearness(GHOST, 'lunge'), 0.5);
    assert.equal(clearness(GHOST, 'plank'), 0.75);
    assert.equal(clearness(GHOST, 'free'), 0.75);
    assert.ok(REFIND.CLEAR > 0.6 && REFIND.CLEAR < 0.8);      // 亂掉的 0.4～0.6，正常的 0.8～0.9
});

test('真的人：一次都不重找；偶爾半秒看不清楚也不會', () => {
    assert.deepEqual(play([[60, REAL]]), []);
    assert.deepEqual(play([[5, REAL], [0.4, GHOST], [5, REAL], [0.4, GHOST], [5, REAL]]), []);
    // 面對手機做伏地挺身，腳被身體擋住：看手，不重找
    assert.deepEqual(play([[30, body({ legs: [0.2, 0.2], arms: [0.85, 0.9] })]], 'pushup'), []);
    // 還不知道在做什麼（AI 全自動）：手看得清楚就不動它
    assert.deepEqual(play([[30, GHOST]], 'free'), []);
});

test('骨架亂掉：1.5 秒後重找；找不到就越隔越久，不會一直重找', () => {
    const at = play([[60, GHOST]]);
    assert.equal(at[0], 1.5);
    const gaps = at.slice(1).map((t, i) => Math.round(t - at[i]));
    assert.deepEqual(gaps, [3, 6, 12, 24]);
});

test('做到一半亂掉：看不清楚 1.5 秒就重找；找回來以後再亂掉，一樣很快', () => {
    const at = play([[10, REAL], [2.2, GHOST], [20, REAL], [2.2, GHOST], [5, REAL]]);
    assert.equal(at.length, 2);
    assert.ok(at[0] >= 11.5 && at[0] <= 12.2, String(at));
    assert.ok(at[1] >= 33.5 && at[1] <= 34.4, String(at));
});

test('沒有人的時候 AI 本來就會整個畫面找：不用叫，也重新算起；重開鏡頭從頭看', () => {
    assert.deepEqual(play([[1.2, GHOST], [0.1, null], [1.2, GHOST], [0.1, null], [1.2, GHOST]]), []);
    const refind = new Refind();
    assert.deepEqual(play([[2, GHOST]], 'squat', refind), [1.5]);
    refind.reset();
    assert.deepEqual(play([[2, GHOST]], 'squat', refind), [1.5]);
});
