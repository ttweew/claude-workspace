// 正面也數（js/analysis/front-count.js、RepCounter 的 front，12/14；12/22 改看屁股自己往下多少）：
// 只用合成的點、合成的人（針孔鏡頭）和示範動畫的火柴人
import test from 'node:test';
import assert from 'node:assert/strict';
import { FrontCounter, HIP_RULES, hipPoints, VIEW_KEEP_MS, KNEE_INFO } from '../js/analysis/front-count.js';
import { RepCounter } from '../js/analysis/reps.js';
import { SQUAT_CONFIG } from '../js/analysis/squat.js';
import { LUNGE_CONFIG, WORKOUTS } from '../js/analysis/workouts.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { parseRecording } from '../js/data/replay-core.js';
import { makeDemoRecording } from './helpers.mjs';

// 33 點：腳踝在 y = 0.85，屁股在上面 h（h 是腿長，畫面高度的比例，站直是 0.4），肩膀在屁股上面 0.25、寬 0.2；其他點放在中間
function points(h, { vis = 0.9, ankleVis = vis } = {}) {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: vis }));
    const put = (pair, dx, y, v = vis) => pair.forEach((i, k) => { lm[i] = { x: 0.5 + (k ? dx : -dx), y, z: 0, visibility: v }; });
    put([11, 12], 0.1, 0.85 - h - 0.25);
    put([23, 24], 0.05, 0.85 - h);
    put([27, 28], 0.05, 0.85, ankleVis);
    return lm;
}

// 每秒 30 格餵一段：from → to（h 直線變化），回傳這段數到的每一下
function feed(counter, state, from, to, ms, opts) {
    const reps = [];
    const n = Math.max(1, Math.round(ms / 33));
    for (let k = 1; k <= n; k++) {
        state.t += 33;
        const r = counter.update(points(from + (to - from) * k / n, opts), state.t);
        if (r.rep) reps.push(r.rep);
    }
    return reps;
}

const near = (a, b, d = 1e-9) => assert.ok(Math.abs(a - b) < d, a + ' 應該是 ' + b);

test('正面也數：一格量四個數字：屁股的位置、軀幹長、肩膀多寬、腿長（看得到的腳踝平均）', () => {
    const p = hipPoints(points(0.4));
    near(p.hip, 0.45);
    near(p.torso, 0.25);
    near(p.wide, 0.2);
    near(p.leg, 0.4);
    // 一隻腳踝比較高（往後踩）：兩隻平均；一隻看不清楚：用看得到的那隻；在畫面外（鏡頭太近時模型腦補的腳）也不用
    const one = points(0.4);
    one[27].y = 0.75;
    near(hipPoints(one).leg, 0.35);
    one[28].visibility = 0.5;
    near(hipPoints(one).leg, 0.3);
    one[28] = { x: 0.5, y: 1.05, z: 0, visibility: 0.9 };
    near(hipPoints(one).leg, 0.3);
    assert.equal(hipPoints(points(0.4, { ankleVis: 0.6 })).leg, null, '兩隻腳踝都看不清楚：屁股照樣量');
    // 看可信度，不看畫骨架的 visible（擋鬼點要連續 0.75 以上才畫）
    const hidden = points(0.4);
    hidden[24] = { ...hidden[24], visible: false, visibility: 0.72 };
    assert.ok(hipPoints(hidden) !== null);
    // 屁股、肩膀有一個看不清楚、沒有這個點、不是數字、跑到畫面外：這一格不量
    for (const bad of [{ visibility: 0.6 }, null, { y: NaN }, { x: Infinity }]) for (const i of [11, 24]) {
        const lm = points(0.4);
        lm[i] = bad && { ...lm[i], ...bad };
        assert.equal(hipPoints(lm), null, i + ' ' + JSON.stringify(bad));
    }
    const low = points(0.4);
    low[23].y = 1.2;
    assert.equal(hipPoints(low), null);
    for (const none of [null, undefined, 'x', []]) assert.equal(hipPoints(none), null);
});

test('正面也數：屁股要往下腿長的多少（深蹲 12/27 從 0.25 改成 0.16，蹲得淺的人也數）；深度計的圈照舊在 0.75、0.8 滿', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(HIP_RULES).map(([k, r]) => [k, [r.drop, r.deep, r.down]])), { squat: [0.16, 0.25, 0.75], lunge: [0.16, 0.2, 0.8] });
    for (const r of Object.values(HIP_RULES)) assert.ok(r.up > r.down && r.up < 1);
});

// 12/22 MM-Fit 休息的片段：一位先生面對鏡頭踢腿、把腳往後拉，29 分鐘被算了 14 下深蹲
test('正面也數的深蹲：站著把一隻腳抬起來（踢腿、把腳往後拉）、原地踏步都不算；抬完腳再蹲照樣算', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    feed(c, s, 0.4, 0.4, 1000);
    // 一隻腳踝抬到膝蓋的高度（屁股到地的一半多一點）：兩腳平均的高度是站直的 72%，12/22 以前會被當成蹲下去
    const kick = (foot, ms = 800) => {
        const reps = [], n = Math.round(ms / 33);
        for (let k = 0; k <= n; k++) {
            const lm = points(0.4), up = 0.22 * Math.sin(Math.PI * k / n);
            lm[foot].y -= up;
            const r = c.update(lm, s.t += 33);
            if (r.rep) reps.push(r.rep);
        }
        return reps;
    };
    const kicks = [];
    for (let i = 0; i < 6; i++) kicks.push(...kick(i % 2 ? 27 : 28), ...feed(c, s, 0.4, 0.4, 200));
    assert.deepEqual(kicks, [], '踢腿、踏步不算');
    assert.equal([...feed(c, s, 0.4, 0.24, 600), ...feed(c, s, 0.24, 0.4, 600), ...feed(c, s, 0.4, 0.4, 300)].length, 1, '蹲下去照樣算');
});

test('正面也數：站直 → 蹲到 6 成 → 站直算一下；記下離開站直、最低、回到站直的時間和最低的比例', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    assert.deepEqual(feed(c, s, 0.4, 0.4, 1000), []);
    const all = [];
    for (let i = 0; i < 3; i++) {
        all.push(...feed(c, s, 0.4, 0.24, 600), ...feed(c, s, 0.24, 0.4, 600), ...feed(c, s, 0.4, 0.4, 300));
    }
    assert.equal(all.length, 3);
    for (const r of all) {
        assert.ok(r.start < r.bottom && r.bottom < r.end, JSON.stringify(r));
        assert.ok(r.end - r.start >= 900 && r.end - r.start <= 1400, '一下約 1.2 秒（平滑晚幾格）：' + (r.end - r.start));
        assert.ok(Math.abs(r.minRatio - 0.6) < 0.05, '最低約站直的 6 成：' + r.minRatio);
    }
});

test('正面也數：兩個門檻中間不算；太快的不算；量不到的格子不影響', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    feed(c, s, 0.4, 0.4, 1000);
    // 只蹲到 0.87：不算；0.8（蹲得淺，12/27 起）：算，但是還不夠低（deep），不看膝蓋
    assert.deepEqual([...feed(c, s, 0.4, 0.348, 500), ...feed(c, s, 0.348, 0.4, 500), ...feed(c, s, 0.4, 0.4, 300)], []);
    const shallow = [...feed(c, s, 0.4, 0.32, 500)];
    assert.ok(c.low && !c.deep);
    shallow.push(...feed(c, s, 0.32, 0.4, 500), ...feed(c, s, 0.4, 0.4, 300));
    assert.equal(shallow.length, 1);
    // 蹲很深但來回不到 0.5 秒（偵測跳動）：不算
    assert.deepEqual([...feed(c, s, 0.4, 0.2, 130), ...feed(c, s, 0.2, 0.4, 130), ...feed(c, s, 0.4, 0.4, 300)], []);
    // 中間有 1 秒看不到人：照樣算這一下
    const reps = feed(c, s, 0.4, 0.24, 600);
    for (let k = 0; k < 30; k++) assert.equal(c.update(null, s.t += 33).rep, null);
    reps.push(...feed(c, s, 0.24, 0.4, 600), ...feed(c, s, 0.4, 0.4, 300));
    assert.equal(reps.length, 1);
});

test('正面也數：看得到腳踝快半秒才開始量；一開始就蹲著的那一下不算；腳踝一直看不到就不數', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    let first = null;
    while (first === null) first = c.update(points(0.4), s.t += 33).ratio;
    assert.ok(s.t >= 450 && s.t <= 550, '從 ' + s.t + ' 毫秒開始量');
    const late = new FrontCounter(HIP_RULES.squat), s2 = { t: 0 };
    // 一開始就蹲著、站起來：不算；接著正常蹲一下：算
    const reps = [...feed(late, s2, 0.22, 0.22, 700), ...feed(late, s2, 0.22, 0.4, 600), ...feed(late, s2, 0.4, 0.4, 600)];
    assert.equal(reps.length, 0);
    reps.push(...feed(late, s2, 0.4, 0.24, 600), ...feed(late, s2, 0.24, 0.4, 600), ...feed(late, s2, 0.4, 0.4, 300));
    assert.equal(reps.length, 1);
    const blind = new FrontCounter(HIP_RULES.squat), s3 = { t: 0 }, no = { ankleVis: 0.3 };
    assert.deepEqual([...feed(blind, s3, 0.4, 0.4, 1000, no), ...feed(blind, s3, 0.4, 0.24, 600, no), ...feed(blind, s3, 0.24, 0.4, 600, no)], []);
});

// 12/22 MM-Fit 弓箭步（w03、w18）：做到最低時後腳被前腳擋住、或前腳踩出畫面，以前那幾格量不到，常漏數
test('正面也數的弓箭步：做到最低時兩隻腳踝都看不到，照樣算', () => {
    const c = new FrontCounter(HIP_RULES.lunge), s = { t: 0 }, no = { ankleVis: 0.2 }, reps = [];
    feed(c, s, 0.4, 0.4, 1000);
    for (let i = 0; i < 3; i++) reps.push(...feed(c, s, 0.4, 0.34, 300), ...feed(c, s, 0.34, 0.22, 400, no), ...feed(c, s, 0.22, 0.34, 400, no), ...feed(c, s, 0.34, 0.4, 300), ...feed(c, s, 0.4, 0.4, 300));
    assert.equal(reps.length, 3);
});

test('正面也數：坐下來 20 秒再站起來不是一下，之後照樣數', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    feed(c, s, 0.4, 0.4, 1000);
    assert.deepEqual([...feed(c, s, 0.4, 0.2, 1200), ...feed(c, s, 0.2, 0.2, 20000), ...feed(c, s, 0.2, 0.4, 1200), ...feed(c, s, 0.4, 0.4, 1000)], []);
    assert.equal([...feed(c, s, 0.4, 0.24, 600), ...feed(c, s, 0.24, 0.4, 600)].length, 1);
    // 組間坐著休息一分鐘，中間動一動（上下 4%，是坐著時腿長的四分之一）：記得站直的樣子，不會當成蹲
    const rest = [...feed(c, s, 0.4, 0.16, 1200), ...feed(c, s, 0.16, 0.16, 30000)];
    for (let i = 0; i < 5; i++) rest.push(...feed(c, s, 0.16, 0.115, 700), ...feed(c, s, 0.115, 0.16, 700), ...feed(c, s, 0.16, 0.16, 4000));
    rest.push(...feed(c, s, 0.16, 0.4, 1200), ...feed(c, s, 0.4, 0.4, 1000));
    assert.deepEqual(rest, []);
    assert.equal([...feed(c, s, 0.4, 0.24, 600), ...feed(c, s, 0.24, 0.4, 600)].length, 1);
});

test('正面也數：3 秒以上沒看到人（可能手機移動過、換了人）重新開始；短短看不到照樣數', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    feed(c, s, 0.4, 0.4, 1000);
    for (let k = 0; k < 100; k++) c.update(null, s.t += 33);
    assert.equal(c.update(points(0.2), s.t += 33).ratio, null, '重新量站直的樣子');
    // 換了一個遠一點的人（腿長一半）：用新的比例數
    feed(c, s, 0.2, 0.2, 1000);
    assert.equal([...feed(c, s, 0.2, 0.12, 600), ...feed(c, s, 0.12, 0.2, 600)].length, 1);
});

// ---------- 合成的人走來走去：站在 d 公尺外，手機鏡頭在 h 公尺高、往上仰 deg 度（針孔鏡頭，畫面直拿） ----------
// 12/22 才發現：以前站直的高度記最近 20 秒，按了「開始」從手機旁邊走到定位再做，前面 20 秒一下都數不到
const PHONES = { 地上: [0.2, 12], 椅子上: [0.5, 5], 桌上: [1, 0], 櫃子上: [1.5, -12] };
function person({ d, dip = 0, lean = 0, kick = 0, step = 0, narrow = 0 }, [h, deg]) {
    const a = deg * Math.PI / 180, hip = 0.92 - dip, chest = [hip + 0.5 * Math.cos(lean), d - 0.5 * Math.sin(lean)], w = 0.18 * (1 - narrow);
    const body = { 11: [-w, ...chest], 12: [w, ...chest], 23: [-0.1, hip, d], 24: [0.1, hip, d], 27: [-0.12, 0.08 + kick, d - step], 28: [0.12, 0.08 + step * 0.1, d + step] };
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
    for (const [i, [x, y, z]] of Object.entries(body)) {
        const up = y - h, deep = z * Math.cos(a) + up * Math.sin(a), q = 0.5 - 0.9 * (up * Math.cos(a) - z * Math.sin(a)) / deep;
        lm[i] = { x: 0.5 + 1.2 * x / deep, y: q, visibility: q > 1.02 || q < -0.02 ? 0.2 : 0.95 };
    }
    return lm;
}
const half = u => (1 - Math.cos(Math.PI * u)) / 2, hump = u => (1 - Math.cos(2 * Math.PI * u)) / 2;
const stand = (d, sec) => [sec, () => ({ d })];
const walk = (a, b, sec) => [sec, u => ({ d: a + (b - a) * u, step: 0.15 * Math.sin(u * 12) })];
const rep = (d, sec = 1.6, lean = 0.6) => [sec, u => ({ d, dip: 0.42 * hump(u), lean: lean * hump(u) })];
const lunge = (d, side) => [2, u => ({ d: d - 0.3 * hump(u), dip: 0.3 * hump(u), step: side * 0.4 * hump(u) })];
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
// script：一段一段 [幾秒, u（0～1）→ 姿勢]；加上偵測的小晃動（固定的亂數，每次一樣）
function act(workout, phone, script, fps = 30) {
    let seed = 11, t = 0, n = 0;
    const shake = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 0.006;
    const c = new FrontCounter(HIP_RULES[workout]);
    for (const [sec, f] of script) for (let k = 1; k <= Math.round(sec * fps); k++) {
        const lm = person(f(k / Math.round(sec * fps)), phone);
        for (const q of lm) { q.x += shake(); q.y += shake(); }
        if (c.update(lm, t += 1000 / fps).rep) n++;
    }
    return n;
}
function everywhere(name, workout, want, script, miss = 0) {
    for (const [where, phone] of Object.entries(PHONES)) for (const fps of [30, 15]) {
        const n = act(workout, phone, script, fps);
        assert.ok(n <= want && n >= want - miss, `${name}（手機在${where}、每秒 ${fps} 格）：數到 ${n}，應該是 ${want}`);
    }
}

test('正面也數：按了開始從手機旁邊走到定位再做，第一下就數得到（手機放四種高度）', () => {
    const go = [stand(1.2, 1), walk(1.2, 3, 2.5)];
    everywhere('停一下再蹲', 'squat', 5, [...go, stand(3, 0.6), ...times(5, () => [rep(3), stand(3, 0.3)])]);
    // 走到定位沒停就連續蹲：前一兩下才知道人換了位置，最多少一下
    everywhere('走到就連續蹲', 'squat', 8, [...go, ...times(8, () => [rep(3)]), stand(3, 1)], 1);
    everywhere('停一下再做弓箭步', 'lunge', 6, [...go, stand(3, 0.6), ...times(6, i => [lunge(3, i % 2 ? 1 : -1), stand(3, 0.3)])]);
    everywhere('從遠的地方走近再蹲', 'squat', 5, [stand(5, 1), walk(5, 3, 2.5), stand(3, 0.6), ...times(5, () => [rep(3), stand(3, 0.3)])]);
});

test('正面也數：走來走去、踢腿、只蹲一點點都不算', () => {
    const pace = [stand(3, 1), ...times(3, () => [walk(3, 1.5, 2), walk(1.5, 3, 2)]), stand(3, 1)];
    const kicks = [stand(3, 1), ...times(6, () => [[1, u => ({ d: 3, kick: 0.45 * hump(u) })], stand(3, 0.3)])];
    for (const w of ['squat', 'lunge']) {
        everywhere('走來走去', w, 0, pace);
        everywhere('踢腿', w, 0, kicks);
    }
    everywhere('蹲 10 公分', 'squat', 0, [stand(3, 1), ...times(5, () => [[1.5, u => ({ d: 3, dip: 0.1 * hump(u) })], stand(3, 0.3)])]);
});

test('正面也數：蹲到底停 4 秒、上身很前傾，不會被當成站在比較遠的地方；每一下往前移一點也照樣數', () => {
    const hold = lean => [[1, u => ({ d: 3, dip: 0.42 * half(u), lean: lean * half(u) })], [4, () => ({ d: 3, dip: 0.42, lean })],
        [1, u => ({ d: 3, dip: 0.42 * (1 - half(u)), lean: lean * (1 - half(u)) })], stand(3, 1)];
    everywhere('停 4 秒', 'squat', 3, [stand(3, 1), ...times(3, () => hold(0.9))]);
    everywhere('往前移', 'squat', 8, [stand(3.4, 1), ...times(8, i => [[1.5, u => ({ d: 3.4 - 0.12 * (i + u), dip: 0.42 * hump(u), lean: 0.6 * hump(u) })]]), stand(2.44, 1)]);
});

// 12/27 REHAB24-6：有人每一下都在底下停 1 秒多，上身前傾、手往前伸，腿剩 0.83 倍，軀幹、肩膀在畫面上也剩 0.83 倍，
//   和站遠一點的人一模一樣，10 下漏了 8 下。分得開的只有腳：真的蹲著，腳沒有動
test('正面也數：蹲到底停一下，軀幹、肩膀和腿一起變短，腳沒動就是還蹲著：照樣數，停著的時候也不會變回站直', () => {
    for (const [dip, lean, narrow] of [[0.16, 0.6, 0.18], [0.24, 0.75, 0.28], [0.24, 0.75, 0.5]]) {
        const at = v => ({ d: 3, dip: dip * v, lean: lean * v, narrow: narrow * v });
        const one = sec => [[0.8, u => at(half(u))], [sec, () => at(1)], [0.8, u => at(1 - half(u))], stand(3, 0.6)];
        everywhere(`往下 ${dip} 公尺、停 1.5 秒`, 'squat', 5, [stand(3, 1), ...times(5, () => one(1.5))]);
        everywhere(`往下 ${dip} 公尺、停 3 秒`, 'squat', 3, [stand(3, 1), ...times(3, () => one(3))]);
        const c = new FrontCounter(HIP_RULES.squat), hold = [];
        let t = 0;
        for (const [sec, f] of [stand(3, 1), ...one(1.5)]) for (let k = 1; k <= sec * 30; k++) {
            const { ratio } = c.update(person(f(k / (sec * 30)), PHONES.桌上), t += 1000 / 30);
            if (sec === 1.5) hold.push(ratio);
        }
        assert.ok(Math.max(...hold.slice(5)) < 0.85, '停著的時候最高 ' + Math.max(...hold.slice(5)));
    }
});

// 12/27（js/ai/refind.js）：Mendeley 有一段，AI 的骨架上下顛倒 2 秒，屁股跑到頭上。以前那裡被當成站直的位置，恢復以後 12 秒內的每一下都漏掉
test('正面也數：骨架上下顛倒 2 秒，不會被當成站直的位置：恢復以後每一下都數得到，中間不會亂數', () => {
    for (const rule of Object.values(HIP_RULES)) {
        const c = new FrontCounter(rule), s = { t: 0 }, reps = [];
        const squat = () => [[0.4, 0.22, 600], [0.22, 0.4, 600], [0.4, 0.4, 300]].forEach(([a, b, ms]) => reps.push(...feed(c, s, a, b, ms)));
        // 顛倒的骨架：屁股在畫面上面、肩膀在屁股下面、腳看不到，每一格亂跳
        const flipped = ms => {
            for (let k = 0, n = Math.round(ms / 33); k < n; k++) {
                s.t += 33;
                const lm = points(0.8 + 0.03 * Math.sin(k * 2.1), { ankleVis: 0.3 });
                [11, 12].forEach(i => { lm[i].y = lm[23].y + 0.2; });
                const r = c.update(lm, s.t);
                if (r.rep) reps.push(r.rep);
            }
        };
        feed(c, s, 0.4, 0.4, 800);
        squat();
        assert.equal(reps.length, 1);
        flipped(2000);
        assert.equal(reps.length, 1, '顛倒的時候不算');
        for (let i = 0; i < 4; i++) squat();
        assert.equal(reps.length, 5, '恢復以後 4 下');
        // 蹲到一半顛倒，站起來才恢復：這一下算不算都可以（真的有一下），後面的不能漏
        reps.push(...feed(c, s, 0.4, 0.3, 300));
        flipped(1000);
        feed(c, s, 0.4, 0.4, 600);
        const before = reps.length;
        for (let i = 0; i < 3; i++) squat();
        assert.equal(reps.length - before, 3);
    }
});

test('正面也數：clearLow（角度那邊已經數了這一下）以後要重新站直才數下一下', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    feed(c, s, 0.4, 0.4, 1000);
    feed(c, s, 0.4, 0.24, 600);
    c.clearLow();
    // 慢慢站起來（1.2 秒）：還蹲著的那幾格不能又算成蹲下去
    assert.deepEqual([...feed(c, s, 0.24, 0.24, 300), ...feed(c, s, 0.24, 0.4, 1200), ...feed(c, s, 0.4, 0.4, 300)], []);
    assert.equal([...feed(c, s, 0.4, 0.24, 600), ...feed(c, s, 0.24, 0.4, 600)].length, 1);
});

test('正面也數：弓箭步往下 16% 就算（12/27 以前要 20%）；深度計的圈照舊往下 20% 才滿', () => {
    // 站直時腿長 0.4：往下 12%、18%、22%。腳沒有動、軀幹只縮一點點（step 前後踩開的真人在 tests/lunge-count.test.mjs）
    const run = low => {
        const c = new FrontCounter(HIP_RULES.lunge), s = { t: 0 };
        feed(c, s, 0.4, 0.4, 1000);
        const down = feed(c, s, 0.4, low, 600), deep = c.deep;
        return [[...down, ...feed(c, s, low, 0.4, 600), ...feed(c, s, 0.4, 0.4, 300)].length, deep];
    };
    assert.deepEqual([run(0.352), run(0.328), run(0.31)], [[0, false], [1, false], [1, true]]);
});

test('正面也數：示範動畫的火柴人正面拍（經過網站的骨架處理）蹲 3 下數到 3 下', () => {
    const rec = parseRecording(JSON.stringify(makeDemoRecording({ yaw: 85, depths: [90, 85, 80] })));
    const pipe = new PosePipeline(), c = new FrontCounter(HIP_RULES.squat);
    let n = 0;
    for (const f of rec.frames) {
        const p = pipe.process(f.raw, f.t, rec.meta.videoWidth, rec.meta.videoHeight);
        if (c.update(p ? p.landmarks : null, f.t).rep) n++;
    }
    assert.equal(n, 3);
});

// RepCounter 加上 front：一格 = 膝蓋角度（側面量的）＋屁股的高度＋拍攝角度
const FRONT_CONFIG = SQUAT_CONFIG;
const pose = (knee, h, view) => ({
    angles: { LEFT_KNEE: knee, RIGHT_KNEE: knee, LEFT_HIP: knee, RIGHT_HIP: knee },
    landmarks: points(h), view: { view }, near: null
});
function run(counter, s, from, to, ms, view) {
    const outs = [];
    const n = Math.max(1, Math.round(ms / 33));
    for (let k = 1; k <= n; k++) {
        s.t += 33;
        const u = k / n;
        outs.push(counter.update(pose(from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, view), s.t));
    }
    return outs;
}
const STAND = [175, 0.4], LOW = [80, 0.24];
const squat = (counter, s, view) => [...run(counter, s, STAND, LOW, 700, view), ...run(counter, s, LOW, STAND, 700, view), ...run(counter, s, STAND, STAND, 300, view)];

test('計次加上正面也數：正面蹲 3 下數 3 下（沒有角度、深度，標成正面），提示是說明不是警告', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'front');
    const outs = [];
    for (let i = 0; i < 3; i++) outs.push(...squat(c, s, 'front'));
    assert.equal(c.reps.length, 3);
    for (const [i, r] of c.reps.entries()) {
        assert.equal(r.n, i + 1);
        assert.equal(r.front, true);
        assert.equal(r.min, null);
        assert.equal(r.depth, null);
        assert.equal(r.minKnee, null, 'decorate 照樣跑（深蹲的 minKnee 跟著是 null）');
        assert.ok(r.minRatio > 0.5 && r.minRatio < 0.75);
        assert.ok(r.start < r.bottom && r.bottom < r.end);
    }
    const last = outs[outs.length - 1];
    assert.equal(last.prompt, KNEE_INFO);
    assert.equal(last.promptKind, '');
    assert.equal(outs.filter(o => o.rep).length, 3, '每一下只回報一次');
});

test('計次加上正面也數：側面照舊用角度數，屁股的高度不會再多數一次', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'side');
    for (let i = 0; i < 3; i++) squat(c, s, 'side');
    assert.equal(c.reps.length, 3);
    assert.ok(c.reps.every(r => !r.front && Math.round(r.min) === 80));
});

test('計次加上正面也數：側面蹲到底、轉成正面才站起來，只算一下（用側面量到的角度）', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'side');
    run(c, s, STAND, LOW, 700, 'side');
    run(c, s, LOW, STAND, 700, 'front');
    run(c, s, STAND, STAND, 600, 'front');
    assert.equal(c.reps.length, 1);
    assert.equal(c.reps[0].front, undefined);
    assert.equal(Math.round(c.reps[0].min), 80);
    // 接著正面蹲：正面也數
    squat(c, s, 'front');
    assert.equal(c.reps.length, 2);
    assert.equal(c.reps[1].front, true);
});

test('計次加上正面也數：側面蹲到底、轉成正面時屁股先回到站直、膝蓋還沒伸直：等角度那邊數，只算一下', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'side');
    run(c, s, STAND, LOW, 700, 'side');
    run(c, s, LOW, [120, 0.4], 500, 'front');   // 屁股已經回到站直的高度，膝蓋才 120°
    run(c, s, [120, 0.4], [120, 0.4], 300, 'front');
    assert.equal(c.reps.length, 0, '角度那一下還在進行（蹲到底了），正面這邊先不數');
    run(c, s, [120, 0.4], STAND, 400, 'front');
    assert.equal(c.reps.length, 1);
    assert.equal(c.reps[0].front, undefined, '是角度那邊數的');
    assert.equal(Math.round(c.reps[0].min), 80);
});

test('計次加上正面也數：側面站起來時膝蓋先伸直（角度那邊數了）、屁股還低，轉成正面也不會再數一次', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'side');
    run(c, s, STAND, LOW, 700, 'side');
    run(c, s, LOW, [165, 0.27], 500, 'side');   // 膝蓋 165°（伸直了），屁股還在站直的 7 成
    assert.equal(c.reps.length, 1);
    run(c, s, [165, 0.27], STAND, 500, 'front');
    run(c, s, STAND, STAND, 500, 'front');
    assert.equal(c.reps.length, 1);
});

test('計次加上正面也數：正面數到一下時，角度那邊沒蹲到底的那一下作廢（下一下從新的開始算）', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'side');
    run(c, s, STAND, [150, 0.33], 400, 'side');   // 側面開始蹲（150°，還沒到 140°）
    run(c, s, [150, 0.33], LOW, 500, 'front');    // 轉成正面蹲到底、站起來
    run(c, s, LOW, STAND, 700, 'front');
    run(c, s, STAND, STAND, 300, 'front');
    assert.equal(c.reps.length, 1);
    assert.equal(c.reps[0].front, true);
    run(c, s, STAND, STAND, 500, 'side');
    squat(c, s, 'side');
    assert.equal(c.reps.length, 2);
    assert.ok(c.reps[1].start > c.reps[0].end, '第二下從正面那一下之後才開始：' + JSON.stringify([c.reps[0].end, c.reps[1].start]));
});

test('計次加上正面也數：正面蹲下去、轉成側面才站起來，最多算一下', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'front');
    run(c, s, STAND, LOW, 700, 'front');
    run(c, s, LOW, STAND, 700, 'side');
    run(c, s, STAND, STAND, 600, 'side');
    assert.ok(c.reps.length <= 1, '不能重複數：' + c.reps.length);
});

test('計次加上正面也數：斜側面時兩邊都在量，只算一下', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'oblique');
    for (let i = 0; i < 2; i++) squat(c, s, 'oblique');
    assert.equal(c.reps.length, 2);
    assert.ok(c.reps.every(r => !r.front));
});

// 12/14 MM-Fit 弓箭步（MediaPipe）：正面那一下站起來的那一格常常跳成斜側面、或量不到膝蓋
test('計次加上正面也數：正面蹲下去、站起來的最後幾格被判成斜側面，照樣算一下（看這一下裡正面拍的格子）', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'front');
    run(c, s, STAND, LOW, 700, 'front');
    run(c, s, LOW, [175, 0.34], 600, 'front');     // 膝蓋已經伸直，屁股還沒回到站直的 9 成
    run(c, s, [175, 0.34], STAND, 300, 'oblique'); // 回到站直的那幾格被判成斜側面
    run(c, s, STAND, STAND, 300, 'oblique');
    assert.equal(c.reps.length, 1);
    assert.equal(c.reps[0].front, true);
    // 接著斜側面蹲：角度那邊數（不會因為剛才的正面再多數）
    squat(c, s, 'oblique');
    assert.equal(c.reps.length, 2);
    assert.equal(c.reps[1].front, undefined);
});

test('計次加上正面也數：站起來的那一格量不到膝蓋（角度那邊沒有數字）、看不出拍攝角度，也照樣算', () => {
    for (const last of ['noKnee', 'noView']) {
        const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
        run(c, s, STAND, STAND, 1000, 'front');
        run(c, s, STAND, LOW, 700, 'front');
        run(c, s, LOW, [175, 0.34], 600, 'front');
        const outs = [];
        for (let k = 1; k <= 10; k++) {
            s.t += 33;
            const h = 0.34 + 0.06 * k / 10;
            const p = last === 'noKnee'
                ? { angles: {}, landmarks: points(h), view: { view: 'front' }, near: null }
                : { ...pose(175, h, null) };
            outs.push(c.update(p, s.t));
        }
        assert.equal(c.reps.length, 1, last);
        assert.equal(outs.filter(o => o.rep).length, 1, last + '：回報一次');
    }
});

test('計次加上正面也數：整下都是側面拍、角度那邊不算的（膝蓋沒彎到），正面這邊也不數', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'side');
    // 屁股降到站直的 6 成，膝蓋只彎到 150°（角度那邊還沒到「蹲下去」）
    run(c, s, STAND, [150, 0.24], 700, 'side');
    run(c, s, [150, 0.24], STAND, 700, 'side');
    run(c, s, STAND, STAND, 300, 'side');
    assert.equal(c.reps.length, 0, '側面拍照舊只用角度');
});

test('計次加上正面也數：斜側面那一下中間有幾格判成正面、角度那邊沒數（膝蓋量到 150°），正面這邊數（屁股真的蹲下去了）', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'oblique');
    run(c, s, STAND, [150, 0.24], 600, 'oblique');
    run(c, s, [150, 0.24], [150, 0.24], 100, 'front');   // 只跳 3 格
    run(c, s, [150, 0.24], STAND, 700, 'oblique');
    run(c, s, STAND, STAND, 300, 'oblique');
    assert.equal(c.reps.length, 1);
    assert.equal(c.reps[0].front, true);
    assert.equal(c.frontFrames({ start: c.reps[0].start * 1000, end: c.reps[0].end * 1000 }), 3);
});

test('計次加上正面也數：正面數到一下的那一格回報站直（角度那邊進行中的那一下作廢）', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'oblique');
    run(c, s, STAND, [150, 0.24], 600, 'oblique');
    run(c, s, [150, 0.24], [150, 0.24], 100, 'front');
    const outs = run(c, s, [150, 0.24], [150, 0.4], 700, 'oblique');   // 屁股回到站直，膝蓋量到的還是 150°
    const hit = outs.find(o => o.rep);
    assert.ok(hit && hit.rep.front, '正面這邊數到');
    assert.equal(hit.state, 'stand', '數到的那一格：角度那邊進行中的那一下作廢、站直');
});

test('計次加上正面也數：記拍攝角度只留最近 20 秒；鏡頭中斷（interrupt）清掉', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 30000, 'front');
    assert.ok(c.views.length > 0 && s.t - c.views[0].t <= VIEW_KEEP_MS);
    assert.equal(c.frontFrames({ start: s.t - 990, end: s.t }), 31);
    assert.equal(c.frontFrames({ start: s.t + 1, end: s.t + 1000 }), 0, '這段沒有格子');
    c.interrupt();
    assert.equal(c.views.length, 0);
});

test('深蹲、弓箭步打開了正面也數；沒有設 front 的計次正面照舊不數、提示側身', () => {
    assert.equal(SQUAT_CONFIG.front, HIP_RULES.squat);
    assert.equal(LUNGE_CONFIG.front, HIP_RULES.lunge);
    assert.ok(!(WORKOUTS.pushup.create().front instanceof FrontCounter), '伏地挺身趴著做，不看屁股離腳踝多高（看肩膀，tests/press-count.test.mjs）');
    const c = new RepCounter({ ...SQUAT_CONFIG, front: undefined }), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'front');
    const outs = [];
    for (let i = 0; i < 2; i++) outs.push(...squat(c, s, 'front'));
    assert.equal(c.reps.length, 0);
    assert.equal(outs[outs.length - 1].promptKind, 'warn');
});

test('計次加上正面也數：重來（reset）、鏡頭中斷（interrupt）會清掉屁股高度的紀錄', () => {
    const c = new RepCounter(FRONT_CONFIG), s = { t: 0 };
    run(c, s, STAND, STAND, 1000, 'front');
    run(c, s, STAND, LOW, 700, 'front');
    c.interrupt();
    assert.equal(c.front.low, null);
    assert.equal(c.front.track.length, 0);
    run(c, s, LOW, STAND, 700, 'front');
    assert.equal(c.reps.length, 0, '中斷前蹲下去的那一下不算');
    c.reset();
    assert.equal(c.front.track.length, 0);
});

test('計次加上正面也數：正面數到一下（finishFront）時，角度那邊進行中的那一下直接作廢、狀態是站直', () => {
    const c = new RepCounter(FRONT_CONFIG);
    c.current = { start: 0, min: 150, reachedDown: false, views: new Set(['side']), samples: [] };
    c.state = 'down';
    const rep = c.finishFront({ start: 1000, bottom: 1500, end: 2100, minRatio: 0.6 });
    assert.equal(c.current, null);
    assert.equal(c.state, 'stand');
    assert.deepEqual([rep.n, rep.start, rep.bottom, rep.end, rep.minRatio, rep.front], [1, 1, 1.5, 2.1, 0.6, true]);
});
