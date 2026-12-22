// 正面也數（js/analysis/front-count.js、RepCounter 的 front，12/14）：只用合成的點和示範動畫的火柴人
import test from 'node:test';
import assert from 'node:assert/strict';
import { FrontCounter, HIP_RULES, hipHeight, MIN_SAMPLES, STAND_WINDOW_MS, VIEW_KEEP_MS } from '../js/analysis/front-count.js';
import { RepCounter } from '../js/analysis/reps.js';
import { SQUAT_CONFIG } from '../js/analysis/squat.js';
import { LUNGE_CONFIG, WORKOUTS } from '../js/analysis/workouts.js';
import { HIP_RULES as TOOL_RULES } from '../tools/hip-count.mjs';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { parseRecording } from '../js/data/replay-core.js';
import { makeDemoRecording } from './helpers.mjs';

// 33 點：屁股在 y = 0.4，腳踝在 0.4 + h（h 是屁股離腳踝多高，畫面高度的比例）；其他點放在中間
function points(h, { vis = 0.9, ankleY } = {}) {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: vis }));
    for (const i of [23, 24]) lm[i] = { x: i === 23 ? 0.45 : 0.55, y: 0.4, z: 0, visibility: vis };
    for (const i of [27, 28]) lm[i] = { x: i === 27 ? 0.45 : 0.55, y: ankleY ?? 0.4 + h, z: 0, visibility: vis };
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

test('正面也數：屁股離腳踝多高＝兩邊腳踝的 y 平均 − 兩邊屁股的 y 平均；四個點都要量得到、在畫面裡', () => {
    assert.ok(Math.abs(hipHeight(points(0.4)) - 0.4) < 1e-9);
    const one = points(0.4);
    one[27].y = 0.9;   // 兩邊腳踝取平均：(0.9 + 0.8) / 2 − 0.4
    assert.ok(Math.abs(hipHeight(one) - 0.45) < 1e-9);
    // 深蹲（12/22）：看比較低的那隻，踩在地上的
    assert.ok(Math.abs(hipHeight(one, 'low') - 0.5) < 1e-9);
    assert.equal(hipHeight(points(0.4, { vis: 0.6 })), null, '可信度不到 0.65');
    assert.equal(hipHeight(points(0.7)), null, '腳踝在畫面外（y = 1.1）：鏡頭太近時模型腦補的腳');
    const hidden = points(0.4);
    hidden[28] = { ...hidden[28], visible: false, visibility: 0.72 };
    assert.ok(hipHeight(hidden) !== null, '看可信度，不看畫骨架的 visible（擋鬼點要連續 0.75 以上才畫）');
    const missing = points(0.4);
    missing[24] = undefined;
    assert.equal(hipHeight(missing), null);
    assert.equal(hipHeight(null), null);
    assert.equal(hipHeight(points(0.4).map(p => ({ ...p, y: NaN }))), null);
});

test('正面也數：門檻和試算工具同一份（tools/hip-count.mjs 從網站匯入）', () => {
    assert.equal(TOOL_RULES, HIP_RULES);
    assert.deepEqual(HIP_RULES, { squat: { down: 0.75, up: 0.9, foot: 'low' }, lunge: { down: 0.8, up: 0.92, foot: 'mean' } });
});

// 12/22 MM-Fit 休息的片段：一位先生面對鏡頭踢腿、把腳往後拉，29 分鐘被算了 14 下深蹲
test('正面也數的深蹲：站著把一隻腳抬起來（踢腿、把腳往後拉）、原地踏步都不算；抬完腳再蹲照樣算', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    feed(c, s, 0.4, 0.4, 1000);
    // 一隻腳踝抬到膝蓋的高度（屁股到地的一半多一點）：兩腳平均的高度是站直的 72%，以前會被當成蹲下去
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
    // 只蹲到 0.8（在 0.75 和 0.9 中間）：不算
    assert.deepEqual([...feed(c, s, 0.4, 0.32, 500), ...feed(c, s, 0.32, 0.4, 500), ...feed(c, s, 0.4, 0.4, 300)], []);
    // 蹲很深但來回不到 0.5 秒（偵測跳動）：不算
    assert.deepEqual([...feed(c, s, 0.4, 0.2, 130), ...feed(c, s, 0.2, 0.4, 130), ...feed(c, s, 0.4, 0.4, 300)], []);
    // 中間有 1 秒看不到人：照樣算這一下
    const reps = feed(c, s, 0.4, 0.24, 600);
    for (let k = 0; k < 30; k++) assert.equal(c.update(null, s.t += 33).rep, null);
    reps.push(...feed(c, s, 0.24, 0.4, 600), ...feed(c, s, 0.4, 0.4, 300));
    assert.equal(reps.length, 1);
});

test('正面也數：量得到的格子不到 MIN_SAMPLES 不數；一開始就蹲著的那一下不算', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    let ratio = null;
    for (let k = 0; k < MIN_SAMPLES - 1; k++) ratio = c.update(points(0.4), s.t += 33).ratio;
    assert.equal(ratio, null);
    assert.ok(c.update(points(0.4), s.t += 33).ratio !== null, '第 MIN_SAMPLES 格開始量比例');
    const late = new FrontCounter(HIP_RULES.squat), s2 = { t: 0 };
    // 一開始就蹲著（站直的高度還不知道）、站起來：不算；接著正常蹲一下：算
    const reps = [...feed(late, s2, 0.22, 0.22, 400), ...feed(late, s2, 0.22, 0.4, 600), ...feed(late, s2, 0.4, 0.4, 600)];
    assert.equal(reps.length, 0);
    reps.push(...feed(late, s2, 0.4, 0.24, 600), ...feed(late, s2, 0.24, 0.4, 600), ...feed(late, s2, 0.4, 0.4, 300));
    assert.equal(reps.length, 1);
});

test('正面也數：站直的高度看最近 20 秒（人往前走、變大了以後照樣數）', () => {
    const c = new FrontCounter(HIP_RULES.squat), s = { t: 0 };
    feed(c, s, 0.3, 0.3, 3000);
    // 往前走：高度 0.3 → 0.45，站著超過 20 秒
    feed(c, s, 0.3, 0.45, 1000);
    feed(c, s, 0.45, 0.45, STAND_WINDOW_MS + 500);
    assert.ok(Math.abs(c.standHeight() - 0.45) < 1e-6, '站直的高度更新成 0.45：' + c.standHeight());
    // 蹲到 0.28：用舊的高度（0.3）是 0.93，不算；用新的高度是 0.62，算
    const reps = [...feed(c, s, 0.45, 0.28, 600), ...feed(c, s, 0.28, 0.45, 600), ...feed(c, s, 0.45, 0.45, 300)];
    assert.equal(reps.length, 1);
    // 往後退：高度 0.45 → 0.3，站著超過 20 秒；站直的高度要跟著變小，不然站起來永遠不到「站直」
    feed(c, s, 0.45, 0.3, 1000);
    feed(c, s, 0.3, 0.3, STAND_WINDOW_MS + 500);
    assert.ok(Math.abs(c.standHeight() - 0.3) < 1e-6, '站直的高度更新成 0.3：' + c.standHeight());
    const back = [...feed(c, s, 0.3, 0.18, 600), ...feed(c, s, 0.18, 0.3, 600), ...feed(c, s, 0.3, 0.3, 300)];
    assert.equal(back.length, 1);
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

test('正面也數：弓箭步的門檻比較高（蹲到 0.78 算，深蹲不算）', () => {
    const run = rule => {
        const c = new FrontCounter(rule), s = { t: 0 };
        feed(c, s, 0.4, 0.4, 1000);
        return [...feed(c, s, 0.4, 0.31, 600), ...feed(c, s, 0.31, 0.4, 600), ...feed(c, s, 0.4, 0.4, 300)].length;
    };
    assert.equal(run(HIP_RULES.lunge), 1);
    assert.equal(run(HIP_RULES.squat), 0);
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
    assert.equal(last.prompt, '這個方向只數次數，側身才看得到姿勢');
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
    assert.equal(c.front.history.length, 0);
    run(c, s, LOW, STAND, 700, 'front');
    assert.equal(c.reps.length, 0, '中斷前蹲下去的那一下不算');
    c.reset();
    assert.equal(c.front.history.length, 0);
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
