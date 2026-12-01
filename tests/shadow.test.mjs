// 影子跟練（12/1，js/analysis/shadow.js、js/ui/shadow-view.js）：影子的節奏、角度換成深度、什麼時候開始和休息、同步分、總結那一句、影子疊在身上的位置
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPOS, isTempo, periodOf, ghostAt, DEPTH_RANGE, depthOfAngle, ShadowCoach, START_DEPTH, IDLE_PERIODS, shadowLine, hasShadow } from '../js/analysis/shadow.js';
import { ghostFigure } from '../js/ui/shadow-view.js';
import { POSES, angleAt } from '../js/ui/demo.js';
import { demoLandmarks } from './helpers.mjs';
import { P } from '../js/skeleton/landmarks.js';

const near = (a, b, eps) => Math.abs(a - b) <= eps;
const T = TEMPOS.normal;

test('影子的節奏：往下、最低點停、往上、站直停，一個節奏接一個節奏', () => {
    assert.equal(periodOf(T), 5);
    assert.deepEqual(ghostAt(0, T), { depth: 0, phase: 'down', cycle: 0 });
    assert.ok(near(ghostAt(1, T).depth, 0.5, 1e-9), '往下走一半時深度一半（開始和結束慢、中間快）');
    assert.equal(ghostAt(2.2, T).phase, 'hold');
    assert.equal(ghostAt(2.2, T).depth, 1);
    assert.equal(ghostAt(3.25, T).phase, 'up');
    assert.ok(near(ghostAt(3.25, T).depth, 0.5, 1e-9));
    assert.deepEqual(ghostAt(4.5, T), { depth: 0, phase: 'top', cycle: 0 });
    assert.equal(ghostAt(5.1, T).cycle, 1);
    // 三種節奏：慢的每一段都比較長；快的和示範動畫一樣（demo.js：1.3、0.4、1.3、0.6）
    assert.ok(periodOf(TEMPOS.slow) > periodOf(TEMPOS.normal) && periodOf(TEMPOS.normal) > periodOf(TEMPOS.fast));
    assert.ok(near(periodOf(TEMPOS.fast), 3.6, 1e-9));
    // 外面來的值先比對清單
    for (const bad of ['constructor', '__proto__', 'toString', '', null, 1]) assert.equal(isTempo(bad), false, String(bad));
});

test('計次的角度換成深度：兩端是示範動畫起始和最低點的角度；比標準深算 1、比站直還直算 0；壞掉的值不算', () => {
    // 深蹲：示範動畫的膝蓋從 168° 到 85°（demo.js）
    assert.ok(near(DEPTH_RANGE.squat.top, 168, 1e-6) && near(DEPTH_RANGE.squat.bottom, 85, 1e-6));
    assert.ok(near(depthOfAngle('squat', 168), 0, 1e-9));
    assert.ok(near(depthOfAngle('squat', 85), 1, 1e-9));
    assert.ok(near(depthOfAngle('squat', 126.5), 0.5, 1e-9));
    assert.equal(depthOfAngle('squat', 60), 1, '蹲得比標準深不扣分');
    assert.equal(depthOfAngle('squat', 179), 0);
    // 伏地挺身看手肘、弓箭步看兩腳膝蓋大的那個（和計次一樣）：示範動畫最低點換算剛好是 1
    for (const id of ['pushup', 'lunge']) {
        const { top, bottom } = DEPTH_RANGE[id];
        assert.ok(top > bottom + 40, id + ' 起始比最低點直');
        assert.equal(depthOfAngle(id, bottom), 1);
    }
    const pose = POSES.pushup(1);
    assert.ok(near(depthOfAngle('pushup', angleAt(pose.angle.from, pose.angle.at, pose.angle.to)), 1, 1e-9));
    for (const bad of [null, undefined, NaN, Infinity, '120', {}]) assert.equal(depthOfAngle('squat', bad), null, String(bad));
    for (const id of ['plank', 'free', 'constructor', 'toString']) assert.equal(depthOfAngle(id, 120), null, id);
    assert.equal(hasShadow('plank'), true);
    assert.equal(hasShadow('free'), false);
    assert.equal(hasShadow('constructor'), false);
});

// 每秒 30 格餵給 ShadowCoach：userAt(秒) 是你的深度（null 是看不到人）；回傳每一格的結果和每一下的分數
// 每一下：深度 0.1 以上開始、回到 0.1 以下結束（簡化的計次，網站的計次在 reps.js）
function play(userAt, { seconds = 30, tempo = 'normal', workout = 'squat' } = {}) {
    const coach = new ShadowCoach(workout, tempo);
    const frames = [], scores = [];
    let start = null;
    for (let i = 0; i < seconds * 30; i++) {
        const t = 1000 + i * 1000 / 30, u = userAt(i / 30);
        frames.push({ t, u, ...coach.update(t, u) });
        if (start === null && u !== null && u > 0.1) start = t;
        if (start !== null && u !== null && u < 0.1) {
            scores.push(coach.scoreRep(start, t));
            start = null;
        }
    }
    return { coach, frames, scores };
}
// 第 2 秒開始照節奏做；lag：第一下之後每一下都比影子晚幾秒（第一下影子等你，所以第一下照樣對）
const follow = (lag = 0, tempo = T, scale = 1) => s => (s < 2 ? 0 : scale * ghostAt(Math.max(0, s - 2 - (s - 2 > 1 ? lag : 0)), tempo).depth);

test('影子等你：站著不動時影子停在站直、不嗶；一往下影子從同一個深度一起開始，開始往下、往上各嗶一聲', () => {
    const { frames } = play(follow(), { seconds: 12 });
    const before = frames.filter(f => f.t < 3000 - 1);
    assert.ok(before.every(f => f.depth === 0 && !f.running && f.cue === null), '還沒往下：影子不動');
    const first = frames.find(f => f.running);
    assert.ok(first.u >= START_DEPTH, '你往下到 ' + START_DEPTH + ' 以上才開始');
    assert.ok(near(first.depth, first.u, 0.02), '影子從你的深度開始：' + first.depth + ' / ' + first.u);
    assert.equal(first.cue, 'down');
    // 兩下：每一下往下、往上各嗶一聲（第一下的「往下」是一開始那一聲）
    const cues = frames.filter(f => f.cue).map(f => f.cue);
    assert.deepEqual(cues.slice(0, 4), ['down', 'up', 'down', 'up']);
});

test('休息：兩個節奏都沒有往下，影子回到站直等；再往下又從你的深度一起開始', () => {
    // 做兩下（10 秒），停 15 秒，再做
    const userAt = s => (s < 2 ? 0 : s < 12 ? ghostAt(s - 2, T).depth : s < 27 ? 0 : ghostAt(s - 27, T).depth);
    const { frames } = play(userAt, { seconds: 35 });
    const idle = frames.filter(f => f.t > 1000 + (12 + IDLE_PERIODS * 5 + 0.5) * 1000 && f.t < 1000 + 27 * 1000);
    assert.ok(idle.length > 30 && idle.every(f => !f.running && f.depth === 0), '休息超過兩個節奏：影子停在站直');
    const again = frames.find(f => f.t > 1000 + 27 * 1000 && f.running);
    assert.ok(again && again.cue === 'down' && near(again.depth, again.u, 0.02), '再往下又一起開始');
});

test('同步分：照節奏 100 分；慢 0.2 秒 80～90；慢 0.5 秒 55～75；只蹲一半 40～55；兩倍速度平均不到 60；慢的節奏照做也 100', () => {
    const avg = list => list.reduce((a, b) => a + b, 0) / list.length;
    const exact = play(follow()).scores;
    assert.ok(exact.length >= 5 && exact.every(s => s === 100), '照節奏：' + exact);
    const lag2 = play(follow(0.2)).scores.slice(1);
    assert.ok(lag2.every(s => s >= 80 && s <= 90), '慢 0.2 秒：' + lag2);
    const lag5 = play(follow(0.5)).scores.slice(1);
    assert.ok(lag5.every(s => s >= 55 && s <= 75), '慢 0.5 秒：' + lag5);
    const half = play(follow(0, T, 0.5)).scores;
    assert.ok(half.every(s => s >= 40 && s <= 55), '只蹲一半：' + half);
    const fast = play(s => (s < 2 ? 0 : ghostAt((s - 2) * 2, T).depth)).scores;
    assert.ok(avg(fast) < 60, '兩倍速度：' + fast);
    const slow = play(follow(0, TEMPOS.slow), { tempo: 'slow', seconds: 40 }).scores;
    assert.ok(slow.length >= 4 && slow.every(s => s === 100), '慢的節奏照做：' + slow);
});

test('同步分不算的時候：影子沒在帶、格子太少、時間壞掉、棒式', () => {
    const coach = new ShadowCoach('squat', 'normal');
    assert.equal(coach.scoreRep(1000, 5000), null, '影子還沒開始');
    for (const [a, b] of [[NaN, 5000], [5000, 1000], [3000, 3000], [null, 5000]]) assert.equal(coach.scoreRep(a, b), null, a + ',' + b);
    // 看不到人（null）的格子不記；壞掉的深度當作看不到
    for (let i = 0; i < 10; i++) coach.update(1000 + i * 33, i % 2 ? null : NaN);
    assert.equal(coach.scoreRep(1000, 2000), null);
    const plank = new ShadowCoach('plank', 'normal');
    assert.deepEqual(plank.update(1000, 0.5), { depth: 0, phase: 'hold', cue: null, running: false }, '棒式：影子停在一直線');
    assert.equal(plank.scoreRep(0, 5000), null);
    assert.equal(new ShadowCoach('free', 'normal').update(1000, 0.5), null, '自由模式沒有影子');
    // 節奏被改壞：用標準
    assert.equal(new ShadowCoach('squat', 'constructor').tempoId, 'normal');
});

test('總結那一句：平均、最好、最差；一下只寫平均；沒有分數不顯示；壞掉的不算', () => {
    assert.equal(shadowLine([]), '');
    assert.equal(shadowLine(null), '');
    assert.equal(shadowLine([{ n: 1, score: 88 }]), '影子跟練（標準節奏）：同步平均 88 分');
    assert.equal(shadowLine([{ n: 1, score: 90 }, { n: 2, score: 95 }, { n: 3, score: 71 }], 'slow'),
        '影子跟練（慢節奏）：同步平均 85 分，最好第 2 下 95 分、最差第 3 下 71 分');
    assert.equal(shadowLine([{ n: 1, score: 80 }, { n: 'x', score: 10 }, { n: 2, score: NaN }, null], 'toString'), '影子跟練（標準節奏）：同步平均 80 分');
    // 每一下都一樣：不寫「最好第 1 下 99 分、最差第 1 下 99 分」
    assert.equal(shadowLine([{ n: 1, score: 99 }, { n: 2, score: 99 }, { n: 3, score: 99 }]), '影子跟練（標準節奏）：同步平均 99 分，每一下都是 99 分');
});

test('影子疊在身上：大小照你的大腿、腳踝對腳踝；你就是標準動作時影子和你的骨架重疊；面向左邊左右翻過來；點不夠不畫', () => {
    const W = 640, H = 480;
    const px = (p, i) => [p[i].x * W, p[i].y * H];
    for (const id of ['squat', 'lunge', 'pushup']) {
        for (const depth of [0, 0.4, 1]) {
            const user = demoLandmarks(id, depth);
            const g = ghostFigure(id, depth, user, W, H, 1);
            assert.ok(g, id + ' ' + depth);
            // 示範動畫放進 640×480 是放大 2.133 倍（tests/helpers.mjs）：影子的每一點都要落在你的點上
            const hip = px(user, P.LEFT_HIP), knee = px(user, P.LEFT_KNEE);
            const pts = g.lines.flat();
            const closest = target => Math.min(...pts.map(p => Math.hypot(p[0] - target[0], p[1] - target[1])));
            assert.ok(closest(hip) < 1 && closest(knee) < 1, id + ' ' + depth + '：影子的髖、膝在你的髖、膝上');
            assert.ok(near(g.unit, 640 * 0.8 / 240, 0.01), '示範動畫 1 單位 = ' + g.unit + ' 像素');
        }
    }
    // 面向左邊（畫面左右翻過來）：影子也翻過來，還是疊在身上
    const flipped = demoLandmarks('squat', 0.7).map(p => ({ ...p, x: 1 - p.x }));
    const g = ghostFigure('squat', 0.7, flipped, W, H, -1);
    const pts = g.lines.flat();
    const hip = px(flipped, P.LEFT_HIP);
    assert.ok(Math.min(...pts.map(p => Math.hypot(p[0] - hip[0], p[1] - hip[1]))) < 1, '面向左邊');
    // 點不夠、看不清楚、動作沒有影子：不畫
    const blind = demoLandmarks('squat', 0.5).map((p, i) => ([P.LEFT_KNEE, P.RIGHT_KNEE].includes(i) ? { ...p, visibility: 0.1 } : p));
    assert.equal(ghostFigure('squat', 0.5, blind, W, H, 1), null);
    assert.equal(ghostFigure('squat', 0.5, [], W, H, 1), null);
    assert.equal(ghostFigure('free', 0.5, demoLandmarks('squat', 0.5), W, H, 1), null);
    assert.equal(ghostFigure('constructor', 0.5, demoLandmarks('squat', 0.5), W, H, 1), null);
    assert.equal(ghostFigure('squat', 0.5, demoLandmarks('squat', 0.5), 0, H, 1), null);
    // 棒式：標準的一直線，腳踝對腳踝
    const plank = ghostFigure('plank', 0, demoLandmarks('plank', 0), W, H, 1);
    assert.ok(plank && plank.lines.length === 2);
});
