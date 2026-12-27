// 雙人對戰（12/1，js/analysis/battle.js）：分左右兩位、誰先做到目標、開始前做的不算、分出勝負後不再數、秒數無條件捨去、外面來的值
// 兩個人用示範動畫的火柴人（tests/helpers.mjs），縮成一半大小，一個站畫面左半邊、一個站右半邊
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoLandmarks } from './helpers.mjs';
import { assignPlayers, Battle, SIDES, isTarget, isBattleWorkout, raceSeconds, secondsText, tallyText, winText, LOST_MS, iou } from '../js/analysis/battle.js';

const W = 640, H = 480;
// 一個人：深度 depth 的深蹲，縮小 scale 倍、腳底放在 (ox, 0.9)
function person(depth, ox, scale = 0.5, id = 'squat') {
    const landmarks = demoLandmarks(id, depth).map(p => ({ ...p, x: ox + (p.x - 0.1) * scale, y: 0.9 - (0.9 - p.y) * scale }));
    const xs = landmarks.map(p => p.x), ys = landmarks.map(p => p.y);
    return { landmarks, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}
// 深蹲的一下：下去 15 格、起來 15 格、站 rest 格（每秒 30 格）
const depthAt = (i, period, rest = 10) => {
    const k = i % period, half = (period - rest) / 2;
    return k < half ? k / half : k < 2 * half ? 2 - k / half : 0;
};

test('分左右：一開始最大的兩個照左右排、後面經過的小個子不算；之後靠重疊跟著同一位，旁邊的人搶不走', () => {
    const a = person(0, 0.05), b = person(0, 0.55), small = person(0, 0.4, 0.2);
    let got = assignPlayers([b, small, a]);
    assert.equal(got.left, a);
    assert.equal(got.right, b);
    // 只看到一個人：看他在畫面的哪一半
    assert.equal(assignPlayers([b]).right, b);
    assert.equal(assignPlayers([a]).left, a);
    // 之後：稍微移動還是同一位；中間多一個人不會被分到
    const prev = { left: a.box, right: b.box };
    const a2 = person(0.3, 0.06), b2 = person(0.5, 0.54), mid = person(0, 0.3, 0.45);
    got = assignPlayers([mid, b2, a2], prev);
    assert.equal(got.left, a2);
    assert.equal(got.right, b2);
    // 左邊那位這一格沒找到：左邊是空的，不會把中間的人當成他（中心離上一格太遠）
    got = assignPlayers([b2, person(0, 0.32, 0.45)], prev);
    assert.equal(got.left, null);
    assert.equal(got.right, b2);
    // 框重疊不夠、但中心很近（每秒格數低、動作大）：還是他
    const jump = person(1, 0.12);
    assert.ok(iou(jump.box, a.box) < 0.2, '重疊 ' + iou(jump.box, a.box));
    assert.equal(assignPlayers([jump, b2], prev).left, jump);
    // 兩位都想要同一個人（框重疊）：給重疊比較多的那位
    const shared = person(0, 0.3);
    got = assignPlayers([shared], { left: person(0, 0.28).box, right: person(0, 0.45).box });
    assert.equal(got.left, shared);
    assert.equal(got.right, null);
    // 放掉位置的那一位（prev 是 null）：在另一位那一邊最大的人就是他
    const back = person(0, 0.1, 0.4), passer = person(0, 0.7, 0.3);
    got = assignPlayers([b2, back, passer], { left: null, right: b.box });
    assert.equal(got.left, back, '左邊找到右邊那位左邊的人，不是右邊後面經過的');
    assert.equal(got.right, b2);
    // 壞掉的框、不是陣列
    assert.deepEqual(assignPlayers(null), { left: null, right: null });
    assert.deepEqual(assignPlayers([{ box: [NaN, 0, 1, 1] }, { box: [0.5, 0.5, 0.4, 0.6] }, null]), { left: null, right: null });
    assert.equal(iou([0, 0, 1, 1], [2, 2, 3, 3]), 0);
});

// 兩位一起比：左邊每下 40 格、右邊每下 60 格（比較慢），目標 5 下
function race(battle, frames, { startAt = 0, leftPeriod = 40, rightPeriod = 60, hideLeft = null } = {}) {
    const events = [];
    for (let i = 0; i < frames; i++) {
        const t = i * 1000 / 30;
        if (i === startAt) battle.start(t);
        const moving = i >= 60;   // 先站 2 秒（個人校正）
        const people = [];
        if (!hideLeft || !hideLeft(i)) people.push(person(moving ? depthAt(i - 60, leftPeriod) : 0, 0.05));
        people.push(person(moving ? depthAt(i - 60, rightPeriod) : 0, 0.55));
        for (const e of battle.update(t, people, W, H)) events.push({ ...e, i });
    }
    return events;
}

test('比賽：左邊做得快先到 5 下贏；每一下都有事件；分出勝負後不再數；結果那一句', () => {
    const battle = new Battle('squat', 5);
    const events = race(battle, 60 + 60 * 6, { startAt: 30 });
    const reps = side => events.filter(e => e.type === 'rep' && e.side === side).map(e => e.n);
    assert.deepEqual(reps('left'), [1, 2, 3, 4, 5]);
    const win = events.find(e => e.type === 'win');
    assert.equal(win.side, 'left');
    assert.equal(battle.winner, 'left');
    // 分出勝負之後右邊不再數
    assert.ok(events.filter(e => e.side === 'right').every(e => e.i <= win.i), '勝負之後沒有事件');
    assert.ok(battle.players.right.count >= 2 && battle.players.right.count < 5, '右邊 ' + battle.players.right.count);
    assert.equal(battle.running, false);
    // 秒數：從開始（第 30 格）到做完第 5 下
    assert.ok(Math.abs(win.ms - (win.i - 30) * 1000 / 30) < 1e-6, String(win.ms));
    assert.match(battle.resultLine(), new RegExp('^左邊贏！5 下用了 ' + secondsText(win.ms) + '；右邊做了 ' + battle.players.right.count + ' 下$'));
});

test('同一格做到目標：平手，不是左邊贏；前後差一格就分得出來；連續比的比數', () => {
    const battle = new Battle('squat', 5);
    const events = race(battle, 60 + 60 * 5, { rightPeriod: 40 });
    const wins = events.filter(e => e.type === 'win');
    assert.deepEqual([wins.length, wins[0].side, battle.winner, battle.running], [1, 'tie', 'tie', false]);
    assert.deepEqual([battle.players.left.count, battle.players.right.count], [5, 5]);
    assert.equal(battle.resultLine(), '平手！兩位都用 ' + secondsText(wins[0].ms) + '做完 5 下');
    assert.equal(events[events.length - 1], wins[0], '平手之後不再數');
    // 左邊慢一格：右邊贏
    const close = new Battle('squat', 5);
    let last = null;
    for (let i = 0; i < 60 + 60 * 5; i++) {
        if (i === 0) close.start(0);
        const at = shift => (i - shift >= 60 ? depthAt(i - shift - 60, 40) : 0);
        for (const e of close.update(i * 1000 / 30, [person(at(1), 0.05), person(at(0), 0.55)], W, H)) last = e;
    }
    assert.deepEqual([last.type, last.side], ['win', 'right']);
    assert.match(close.resultLine(), /^右邊贏！5 下用了 .+；左邊做了 4 下$/);
    assert.deepEqual(['left', 'right', 'tie'].map(winText), ['左邊贏！', '右邊贏！', '平手！']);
    assert.deepEqual([tallyText({ left: 1, right: 0 }), tallyText({ left: 1, right: 2 })], ['', '。目前左邊贏 1 場、右邊贏 2 場']);
});

test('開始前做的不算；中途有一位被擋住一下，計次照常；兩位都在才算到齊', () => {
    // 第 150 格才開始：前面做的（約 2 下）不算
    const battle = new Battle('squat', 5);
    const events = race(battle, 60 + 60 * 8, { startAt: 150 });
    const first = events.find(e => e.type === 'rep');
    assert.ok(first.i >= 150 && first.n === 1, '開始後的第 1 下 ' + JSON.stringify(first));
    assert.equal(events.find(e => e.type === 'win').side, 'left');
    // 左邊中間有 10 格看不到（被擋住）：位置留著，之後照樣是同一位
    const hidden = new Battle('squat', 5);
    const ev = race(hidden, 60 + 60 * 6, { hideLeft: i => i >= 100 && i < 110 });
    assert.equal(ev.find(e => e.type === 'win').side, 'left');
    assert.ok(hidden.present('left', (60 + 60 * 6 - 1) * 1000 / 30) || hidden.winner, '左邊還在');
    // 看不到超過 LOST_MS 就放掉位置
    const lost = new Battle('squat', 5);
    lost.update(0, [person(0, 0.05), person(0, 0.55)], W, H);
    lost.update(LOST_MS + 100, [person(0, 0.55)], W, H);
    assert.equal(lost.players.left.box, null);
    assert.ok(lost.players.right.box);
    assert.equal(lost.present('left', LOST_MS + 100), false);
    assert.equal(lost.present('right', LOST_MS + 100), true);
});

test('蹲太淺沒有算的那一下（12/27）：說是哪一位，不算進次數；開始以前的不說', () => {
    // 右邊那位第 1、3 下只蹲三成（膝蓋約 136°），左邊每一下都夠低；第 118 格開始：第 1 下是開始以前做的
    const battle = new Battle('squat', 10), out = [];
    for (let i = 0; i < 60 + 60 * 5; i++) {
        if (i === 118) battle.start(i * 1000 / 30);
        const k = i - 60, n = Math.floor(k / 60);
        out.push(...battle.update(i * 1000 / 30, [person(k < 0 ? 0 : depthAt(k, 60), 0.05), person(k < 0 ? 0 : depthAt(k, 60) * (n === 0 || n === 2 ? 0.3 : 1), 0.55)], W, H).map(e => ({ ...e, i })));
    }
    const misses = out.filter(e => e.type === 'miss');
    assert.deepEqual(misses.map(e => e.side), ['right']);
    assert.ok(misses[0].i > 180 && misses[0].i <= 240, '第 3 下站起來的時候：' + misses[0].i);
    assert.deepEqual([battle.players.left.count, battle.players.right.count], [4, 3]);
});

test('外面來的值：動作、目標不在清單裡就用預設（深蹲、10 下）；秒數一律無條件捨去', () => {
    assert.equal(new Battle('constructor', 7).workoutId, 'squat');
    assert.equal(new Battle('pushup', 7).target, 10);
    assert.equal(new Battle('lunge', 20).target, 20);
    assert.equal(isTarget('5'), false);
    assert.equal(isBattleWorkout('plank'), false);
    assert.equal(isBattleWorkout('__proto__'), false);
    assert.deepEqual(SIDES, ['left', 'right']);
    assert.equal(raceSeconds(23499), 23.4);
    assert.equal(raceSeconds(23400), 23.4);
    assert.equal(raceSeconds(-5), 0);
    assert.equal(secondsText(9999), '9.9 秒');
    assert.equal(new Battle('squat', 5).resultLine(), '');
});
