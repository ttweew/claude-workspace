// 伏地挺身從哪個方向拍都數得到（js/analysis/press-count.js、pushup.js，12/22）：只用示範動畫的火柴人和合成的點
import test from 'node:test';
import assert from 'node:assert/strict';
import { PressCounter, PRESS, pressPoints, onFloor, KEEP_MS, LOST_MS } from '../js/analysis/press-count.js';
import { PushupCounter, NO_ELBOW } from '../js/analysis/pushup.js';
import { RepCounter } from '../js/analysis/reps.js';
import { FRONT_INFO, FRONT_REP_TEXT, FRONT_WORKOUTS } from '../js/analysis/front-count.js';
import { WORKOUTS, PUSHUP_CONFIG } from '../js/analysis/workouts.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { repGauge } from '../js/analysis/depth-gauge.js';
import { summarize, describe, validSession } from '../js/analysis/session.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { P } from '../js/skeleton/landmarks.js';
import { demoLandmarks } from './helpers.mjs';

const W = 640, H = 480;

const SECONDS = 1.6;
const wave = t => (1 - Math.cos(2 * Math.PI * t)) / 2;     // 0 → 1 → 0
const map = (lm, fn) => lm.map((p, i) => fn({ ...p }, i));

// 照順序餵：steps 是 [每格的點（k：0～1 這一段做到哪）, 秒]；回傳每一格的結果
function feed(counter, steps, { fps = 30, t = 0, pipeline = new PosePipeline() } = {}) {
    const outs = [], step = 1000 / fps;
    for (const [frame, seconds] of steps) {
        const n = Math.round(seconds * fps);
        for (let i = 0; i < n; i++) {
            const lm = frame(i / n);
            outs.push({ t: t += step, ...counter.update(lm ? pipeline.process(lm, t, W, H) : null, t) });
        }
    }
    return outs;
}
const still = (opts = {}, depth = 0) => () => demoLandmarks('pushup', depth, opts);
const push = (opts = {}, from = 0, to = 1) => k => demoLandmarks('pushup', from + (to - from) * wave(k), opts);
const times = (n, step) => Array.from({ length: n }, () => step);
// 斜前面拍：身體往鏡頭方向縮短（左右的距離剩一半不到）、離鏡頭近一點，看起來不是躺平的（和地面夾 45° 以上）
const diagonal = lm => map(lm, p => ({ ...p, x: 0.5 + (p.x - 0.5) * 0.45, y: 0.85 + (p.y - 0.85) * 1.6 }));
// 站著、手垂在身體兩邊（畫面高度的比例）：頭 0.15、肩 0.25、手腕 0.55、屁股 0.52、膝 0.72、腳踝 0.92
function standing({ x = 0.5, dy = 0, hands = 0, scale = 1 } = {}) {
    const at = (y, dx) => ({ x: x + dx * scale, y: 0.92 + (y + dy - 0.92) * scale, z: 0, visibility: 0.95 });
    const lm = Array.from({ length: 33 }, () => at(0.15, 0));
    for (const [side, s] of [['LEFT', 1], ['RIGHT', -1]]) {
        const set = (name, y, dx) => { lm[P[side + '_' + name]] = at(y, dx * s); };
        set('SHOULDER', 0.25, 0.06); set('ELBOW', 0.4 + hands / 2, 0.08); set('WRIST', 0.55 + hands, 0.08); set('HIP', 0.52, 0.04);
        lm[P[side + '_KNEE']] = { ...at(0.72, 0.04 * s), y: 0.92 - 0.2 * scale }; lm[P[side + '_ANKLE']] = { ...at(0.92, 0.04 * s), y: 0.92 };
    }
    return lm;
}

test('肩膀離手多高：看得到的手腕的平均 − 兩邊肩膀的平均；手腕貼著畫面下緣一點點也算，肩膀要兩邊都看得到', () => {
    const lm = demoLandmarks('pushup', 0), p = pressPoints(lm);
    assert.ok(Math.abs(p.height - (lm[P.LEFT_WRIST].y - lm[P.LEFT_SHOULDER].y)) < 1e-9);
    const change = (ids, patch) => map(lm, (q, i) => (ids.includes(i) ? { ...q, ...patch } : q));
    // 一隻手看不到：用另一隻；手機放地上時手掌在畫面外一點點（MM-Fit 就有三段）
    assert.ok(Math.abs(pressPoints(change([P.LEFT_WRIST], { visibility: 0.1 })).height - p.height) < 1e-9);
    assert.ok(pressPoints(change([P.LEFT_WRIST, P.RIGHT_WRIST], { y: 1.05 })) !== null, '超出一點點');
    assert.equal(pressPoints(change([P.LEFT_WRIST, P.RIGHT_WRIST], { y: 1.2 })), null, '離畫面太遠是模型猜的');
    assert.equal(pressPoints(change([P.LEFT_WRIST, P.RIGHT_WRIST], { visibility: 0.4 })), null);
    assert.equal(pressPoints(change([P.LEFT_SHOULDER], { visibility: 0.5 })), null, '少一邊肩膀，斜著拍時高度會差很多');
    assert.equal(pressPoints(null), null);
    assert.equal(pressPoints([]), null);
    assert.equal(pressPoints(lm.map(q => ({ ...q, y: NaN }))), null);
});

test('手撐在地上：手腕不比腳踝高（看不到腳踝看膝蓋、再看不到看屁股）；站著、手垂著不是', () => {
    const one = lm => { const p = pressPoints(lm); return onFloor([p], p.height); };
    const hide = (lm, ...parts) => map(lm, (q, i) => (parts.some(k => i === P['LEFT_' + k] || i === P['RIGHT_' + k]) ? { ...q, visibility: 0.1 } : q));
    for (const yaw of [0, 1]) {
        const lm = demoLandmarks('pushup', 0, { yaw });
        assert.ok(one(lm) && one(hide(lm, 'ANKLE')) && one(hide(lm, 'ANKLE', 'KNEE')), '伏地挺身 yaw ' + yaw);
        assert.equal(one(hide(lm, 'ANKLE', 'KNEE', 'HIP')), false, '下半身都看不到：不知道，不算');
    }
    const up = standing();
    assert.ok(!one(up) && !one(hide(up, 'ANKLE')) && !one(hide(up, 'ANKLE', 'KNEE')), '站著');
    // 斜後面拍（腳比手靠近手機，12/23）：手比較遠，在畫面上比腳踝高一大截；腿是平的、手比屁股低，照樣是撐在地上
    const feetNear = map(demoLandmarks('pushup', 0), (q, i) => ({ ...q, y: q.y + (i >= 25 ? 0.1 : 0) }));
    assert.ok(one(feetNear));
    assert.equal(one(map(feetNear, (q, i) => (i >= 27 ? { ...q, x: feetNear[P.LEFT_HIP].x, y: q.y + 0.2 } : q))), false, '腿是直的：站著、手撐膝蓋喘氣');
});

// 12/23：真人影片縮小成走遠的樣子時，趴在近處的那一格（肩膀離手很高）一直留著，之後每一下都被說「肩膀還沒回來」
test('肩膀回來了沒：只看最近 12 秒，很久以前離手機比較近、比較高的那一格不算', () => {
    const c = new PressCounter(), at = (t, h) => c.track.push({ t, height: h, wrist: 0.8, shoulder: 0.8 - h, legs: {}, floor: true });
    at(0, 0.4);
    for (let t = 1000; t <= 11000; t += 100) at(t, 0.1);
    assert.equal(c.stillLow(0), true, '12 秒以內：還沒回來');
    for (let t = 11100; t <= 13000; t += 100) at(t, 0.1);
    assert.equal(c.stillLow(0), false);
});

// 12/23 MM-Fit w00 最後一下：肩膀先回來（算了一下），手肘 1 秒多以後才伸直，以前又算一下
test('肩膀已經算過的那一下，手肘晚一點才伸直：肩膀沒有再往下就不算第二下', () => {
    const c = new PressCounter(), at = (t, h) => c.track.push({ t, height: h, wrist: 0.8, shoulder: 0.8 - h, legs: {}, floor: true });
    [0.3, 0.2, 0.1, 0.2, 0.3, 0.3].forEach((h, i) => at(i * 100, h));
    assert.equal(c.dropped(200), false, '從最低點一路往上');
    [0.3, 0.27, 0.22].forEach((h, i) => at(600 + i * 100, h));
    assert.equal(c.dropped(200), true, '又往下超過兩成');
    assert.equal(c.dropped(750), true, '看得到的格子太少：不擋');
});

// 12/23 真人的錄影抽成每秒 6 格重數：以前要看滿 15 格（2.5 秒）才開始數，65 組只有 35 組全對，都少第一下
test('手機慢也數得到第一下：撐好要看多久是照時間，不照格數；每秒 30 格時和以前一樣（15 格）', () => {
    for (const fps of [30, 15, 10, 8, 6, 5]) {
        const c = WORKOUTS.pushup.create();
        feed(c, [[still({ yaw: 1 }), 0.8], ...times(5, [push({ yaw: 1 }), 2]), [still({ yaw: 1 }), 1]], { fps });
        assert.equal(c.reps.length, 5, '每秒 ' + fps + ' 格');
    }
    const ready = fps => { const c = new PressCounter(); let n = 0, out; do out = c.update(demoLandmarks('pushup', 0, { yaw: 1 }), n++ * 1000 / fps); while (out.ratio === null && n < 99); return n; };
    assert.deepEqual([30, 10, 6, 4].map(ready), [15, 6, 4, 3], '第幾格開始知道撐直有多高');
    // 中間一直沒看到人：空著的時間不算進去（看到兩格、隔 1 秒，還不能開始數）
    const c = new PressCounter(), at = t => c.update(demoLandmarks('pushup', 0, { yaw: 1 }), t).ratio;
    assert.deepEqual([at(0), at(1000)], [null, null]);
});

test('正面、斜前面拍：每一下都數到，只有次數（沒有角度、深度、錯誤）；說明側身才看得到姿勢，不是警告', () => {
    for (const [name, frame] of [['正面', opts => push({ yaw: 1, ...opts })], ['斜前面', () => k => diagonal(push({ yaw: 0.35 })(k))]]) {
        const c = WORKOUTS.pushup.create();
        const rest = name === '正面' ? still({ yaw: 1 }) : () => diagonal(still({ yaw: 0.35 })());
        const outs = feed(c, [[rest, 1.5], ...times(4, [frame(), SECONDS]), [rest, 1]]);
        assert.equal(c.reps.length, 4, name);
        for (const r of c.reps) {
            assert.deepEqual([r.front, r.min, r.depth], [true, null, null], name);
            assert.ok(r.end - r.start > 0.5 && r.end - r.start < SECONDS && r.bottom > r.start && r.bottom < r.end, name + ' ' + (r.end - r.start));
        }
        assert.deepEqual(c.reps.map(r => r.n), [1, 2, 3, 4]);
        // 撐好 2 秒以後一直寫著（斜前面拍時每一下夾角都會變，字不能一直閃）
        const later = outs.slice(60);
        assert.ok(later.every(o => o.prompt === FRONT_INFO && o.promptKind === ''), name + ' ' + later.filter(o => o.prompt !== FRONT_INFO).length);
        assert.ok(!later.some(o => o.off), name + '：手撐在地上就是擺好了，不要再叫他趴下');
        assert.equal(c.posed, true);
    }
    assert.ok(FRONT_WORKOUTS.includes('pushup') && !FRONT_WORKOUTS.includes('plank'));
});

test('側面、手肘每一下都伸直：和只看手肘的一模一樣（頭尾、角度、深度都不變）', () => {
    const steps = [[still(), 1], [push(), SECONDS], [push({}, 0, 0.62), SECONDS], [still(), 0.5], ...times(3, [push(), 1.1]), [still(), 1]];
    const mine = WORKOUTS.pushup.create(), plain = new RepCounter({ ...PUSHUP_CONFIG, front: undefined });
    feed(mine, steps);
    feed(plain, steps);
    assert.equal(plain.reps.length, 5);
    assert.deepEqual(mine.reps, plain.reps);
    assert.deepEqual(mine.reps.map(r => r.depth), ['good', 'close', 'good', 'good', 'good']);
});

test('側面、手肘沒有伸到 140° 就接著往下：以前一下都不算，現在每一下都算、還有深度', () => {
    // 撐起來只到手肘約 133°（示範動畫的 0.25），累了的人常常這樣（MM-Fit 135～148°）
    const steps = [[still({}, 0.25), 1], ...times(5, [push({}, 0.25, 1), 1.2]), [still({}, 0.25), 1.5]];
    const plain = new RepCounter({ ...PUSHUP_CONFIG, front: undefined }), c = WORKOUTS.pushup.create();
    feed(plain, steps);
    assert.equal(plain.reps.length, 0, '只看手肘');
    const outs = feed(c, steps);
    assert.equal(c.reps.length, 5);
    for (const r of c.reps) {
        assert.ok(!r.front && r.depth === 'good' && Math.abs(r.min - 89) < 3, r.depth + ' ' + r.min);
        assert.ok(r.end - r.start > 0.7 && r.end - r.start < 1.3, '一下 ' + (r.end - r.start).toFixed(2) + ' 秒');
    }
    // 前後兩下不重疊；最後一下撐回來之後約 0.6 秒就算（不用等他伸直）
    for (let i = 1; i < 5; i++) assert.ok(c.reps[i].start >= c.reps[i - 1].end - 1e-9, i);
    const last = outs.filter(o => o.rep).at(-1).t / 1000;
    assert.ok(last - (1 + 5 * 1.2) < 0.75, '最後一下 ' + last);
    // 撐在上面休息 4 秒再做：休息的時間不算進下一下
    feed(c, [[still({}, 0.25), 4], [push({}, 0.25, 1), 1.2], [still({}, 0.25), 1]], { t: 9000 });
    assert.equal(c.reps.length, 6);
    assert.ok(c.reps[5].end - c.reps[5].start < 1.3, '休息完那一下 ' + (c.reps[5].end - c.reps[5].start));
});

test('手肘的角度在最低點亂跳到伸直（斜前面拍、YOLO 常有）：肩膀還沒回來就不信，一下不會算成兩下', () => {
    // 最低點那 0.2 秒手肘被看到別的地方去：手肘放在肩膀和手腕的連線上（約 180°）
    const glitch = k => {
        const lm = push()(k);
        if (Math.abs(k - 0.5) > 0.07) return lm;
        for (const s of ['LEFT', 'RIGHT']) {
            const a = lm[P[s + '_SHOULDER']], b = lm[P[s + '_WRIST']];
            lm[P[s + '_ELBOW']] = { ...lm[P[s + '_ELBOW']], x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        }
        return lm;
    };
    const steps = [[still(), 1], ...times(4, [glitch, 2.4]), [still(), 1]];
    const plain = new RepCounter({ ...PUSHUP_CONFIG, front: undefined }), c = WORKOUTS.pushup.create();
    feed(plain, steps);
    feed(c, steps);
    assert.ok(plain.reps.length > 4, '只看手肘會多數：' + plain.reps.length);
    assert.equal(c.reps.length, 4);
});

test('側面、最低的時候剛好看不到手肘：照樣算一下，但只數次數，不說他太淺；一直看不到手肘時說明原因', () => {
    const noElbow = (frame, when) => k => { const lm = frame(k); if (when(k)) for (const s of ['LEFT', 'RIGHT']) lm[P[s + '_ELBOW']].visibility = 0.05; return lm; };
    const c = WORKOUTS.pushup.create();
    const low = noElbow(push(), k => k > 0.22 && k < 0.78);
    let outs = feed(c, [[still(), 1], ...times(3, [low, 2]), [still(), 1]]);
    assert.equal(c.reps.length, 3);
    assert.ok(c.reps.every(r => r.front && r.depth === null), JSON.stringify(c.reps.map(r => r.depth)));
    assert.ok(!outs.some(o => o.prompt === NO_ELBOW), '只是最低的時候看不到，不用一直講');
    // 整段都看不到手肘（手臂被擋住）：數得到，說明怎麼拍才看得到
    c.reset();
    const hidden = noElbow(push(), () => true), rest = noElbow(still(), () => true);
    outs = feed(c, [[rest, 2], ...times(3, [hidden, SECONDS]), [rest, 1]]);
    assert.equal(c.reps.length, 3);
    assert.ok(outs.at(-1).prompt === NO_ELBOW && outs.at(-1).promptKind === '');
    assert.ok(outs.findIndex(o => o.prompt === NO_ELBOW) >= 45, '撐好 1.5 秒以後才說');
});

test('不是伏地挺身的不算：站著蹲下去、彎腰（手跟著動）、舉手、撐著不動、單手離地', () => {
    const count = steps => { const c = WORKOUTS.pushup.create(); feed(c, steps); return c.reps.length; };
    assert.equal(count([[() => standing(), 1.5], ...times(4, [k => standing({ dy: 0.18 * wave(k) }), SECONDS])]), 0, '站著往下蹲，手跟著下去');
    assert.equal(count([[() => standing(), 1.5], ...times(4, [k => standing({ hands: -0.28 * wave(k) }), SECONDS])]), 0, '站著舉手，肩膀沒動');
    // 趴好之後手拿起來（擦汗）：手腕動得比肩膀多
    const lift = k => map(still({ yaw: 1 })(), (p, i) => (i === P.LEFT_WRIST || i === P.RIGHT_WRIST ? { ...p, y: p.y - 0.09 * wave(k) } : p));
    assert.equal(count([[still({ yaw: 1 }), 1.5], ...times(3, [lift, SECONDS])]), 0, '手動、肩膀不動');
    assert.equal(count([[still({ yaw: 1 }), 12]]), 0, '撐著不動');
    // 只動一點點（肩膀降不到兩成，手肘約 116°）：正面看不出來，不算
    assert.equal(count([[still({ yaw: 1 }), 1.5], ...times(3, [push({ yaw: 1 }, 0, 0.45), SECONDS])]), 0, '只點一下');
});

test('剛按開始時人離手機很近：手臂在畫面上很長，不會害前幾下數不到', () => {
    const c = WORKOUTS.pushup.create();
    // 站在手機旁邊 3 秒（肩膀到手腕是撐在地上時的兩倍多），再退後趴下做 5 下；全部在同一個 20 秒裡
    const outs = feed(c, [[() => standing({ scale: 1.7, x: 0.5 }), 3], [() => standing(), 2], [still({ yaw: 1 }), 1], ...times(5, [push({ yaw: 1 }), SECONDS]), [still({ yaw: 1 }), 0.6]]);
    assert.ok(outs.at(-1).t < KEEP_MS);
    assert.equal(c.reps.length, 5);
});

test('AI 暫時找不到人：不到 3 秒的照樣算這一下；更久就不算（不知道中間發生什麼）', () => {
    const half = (from, to) => k => demoLandmarks('pushup', from + (to - from) * k, { yaw: 1 });
    for (const [gone, reps] of [[1, 1], [LOST_MS / 1000 + 0.5, 0]]) {
        const c = WORKOUTS.pushup.create();
        feed(c, [[still({ yaw: 1 }), 1.5], [half(0, 1), 0.6], [() => null, gone], [half(1, 0), 0.6], [still({ yaw: 1 }), 1]]);
        assert.equal(c.reps.length, reps, '不見 ' + gone + ' 秒');
    }
});

test('手機比較慢（每秒 10 格）、做得比較快（一下 1 秒）：正面、側面都數得到', () => {
    for (const yaw of [0, 1]) {
        const c = WORKOUTS.pushup.create();
        feed(c, [[still({ yaw }), 2], ...times(6, [push({ yaw }), 1]), [still({ yaw }), 1]], { fps: 10 });
        assert.equal(c.reps.length, 6, 'yaw ' + yaw);
    }
});

test('做到一半轉身（側面 → 正面 → 側面）：同一下不會算兩次，側面的有深度、正面的只數次數', () => {
    const c = WORKOUTS.pushup.create();
    feed(c, [[still(), 1], ...times(2, [push(), SECONDS]), [still({ yaw: 1 }), 1], ...times(2, [push({ yaw: 1 }), SECONDS]), [still(), 1], ...times(2, [push(), SECONDS]), [still(), 1]]);
    assert.deepEqual(c.reps.map(r => !!r.front), [false, false, true, true, false, false]);
});

test('面對鏡頭、還沒趴下：說怎麼開始（不是叫他側身）', () => {
    let outs = feed(WORKOUTS.pushup.create(), [[() => standing(), 3]]);
    assert.ok(/趴下/.test(outs.at(-1).prompt) && outs.at(-1).off === true && outs.at(-1).promptKind === '', outs.at(-1).prompt);
    // 側躺著面對鏡頭（身體是躺平的、手沒有撐在地上）：說要側身
    const flat = () => map(still({ yaw: 1 })(), (p, i) => (i === P.LEFT_WRIST || i === P.RIGHT_WRIST ? { ...p, y: p.y - 0.2 } : p));
    outs = feed(WORKOUTS.pushup.create(), [[flat, 3]]);
    assert.match(outs.at(-1).prompt, /側身/);
});

test('深度計：看不到手肘時跟著肩膀的高度（藍色），看得到時照手肘', () => {
    const words = WORKOUTS.pushup.gauge, show = o => repGauge(o, PUSHUP_CONFIG, words);
    const front = feed(WORKOUTS.pushup.create(), [[still({ yaw: 1 }), 2], [k => demoLandmarks('pushup', k, { yaw: 1 }), 1]]);
    assert.deepEqual(show(front[55]), { fill: 0, tone: '', word: '往下' }, '撐著');
    const g = show(front.at(-1));
    assert.ok(g.fill === 1 && g.tone === 'front' && g.word === '撐直', JSON.stringify(g));
    const side = feed(WORKOUTS.pushup.create(), [[still(), 2], [k => demoLandmarks('pushup', k), 1]]);
    assert.ok(side.every(o => o.hip === null));
    assert.equal(show(side.at(-1)).tone, 'good');
});

test('重來、鏡頭中斷：進行中的那一下作廢，做完的（中斷時）留著', () => {
    const c = WORKOUTS.pushup.create(), half = k => demoLandmarks('pushup', k, { yaw: 1 });
    feed(c, [[still({ yaw: 1 }), 1.5], [push({ yaw: 1 }), SECONDS], [half, 0.8]]);
    assert.ok(c.front.low, '往下中');
    c.interrupt();
    assert.deepEqual([c.reps.length, c.front.low, c.front.track.length, c.due, c.posed], [1, null, 0, null, false]);
    c.reset();
    assert.equal(c.reps.length, 0);
    // 等手肘伸直的那 0.6 秒裡鏡頭中斷：那一下不會之後又冒出來
    feed(c, [[still({}, 0.25), 1], [push({}, 0.25, 1), 1.2], [still({}, 0.25), 0.1]]);
    assert.ok(c.due, '等著');
    c.interrupt();
    feed(c, [[still({}, 0.25), 2]], { t: 60000 });
    assert.equal(c.reps.length, 0);
});

test('整次運動：正面數的沒有錯誤、相似度，總結寫幾下只數次數，紀錄格式過得了檢查', () => {
    const tracker = new WorkoutTracker('pushup'), pipeline = new PosePipeline();
    let t = 0;
    const run = (frame, seconds) => { for (let i = 0; i < seconds * 30; i++) tracker.update(pipeline.process(frame(i / (seconds * 30)), t += 1000 / 30, W, H), t); };
    run(still(), 1); run(push(), SECONDS); run(push(), SECONDS); run(still({ yaw: 1 }), 1);
    run(push({ yaw: 1 }), SECONDS); run(still({ yaw: 1 }), 1);
    assert.equal(tracker.items.length, 3);
    const last = tracker.items[2];
    assert.deepEqual([last.front, last.errors, last.similarity ?? null], [true, [], null]);
    assert.equal(WORKOUTS.pushup.toast(last), '第 3 下 · ' + FRONT_REP_TEXT);
    const s = summarize('pushup', tracker.items, 1e12, 1e12 + 60000);
    assert.equal(s.front, 1);
    assert.ok(validSession(s));
    assert.match(describe(s)[0], /^伏地挺身 3 下：到位 2、再低一點 0、太淺 0；只數次數的 1 下$/);
});

test('門檻：寫在程式裡的數字（改了要用 MM-Fit、休息的片段、Mendeley 重算，docs/mmfit.md）', () => {
    assert.deepEqual(PRESS, { DROP: 0.2, BACK: 0.5, HANDS: 1, TOP: 0.1, ANKLE: -0.1, KNEE: -0.2, HIP: 0.3, FLAT: 1 });
    assert.deepEqual(PUSHUP_CONFIG.front, { down: 0.8, up: 0.9 });
    assert.ok(new PushupCounter(PUSHUP_CONFIG).front instanceof PressCounter);
});
