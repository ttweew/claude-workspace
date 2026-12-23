// 影子跟練（12/1，js/analysis/shadow.js、js/ui/shadow-view.js）：影子的節奏、你做到哪裡（和深度計同一把尺）、什麼時候開始和休息、
//   同步分和差在哪、總結那一句、影子疊在身上的位置（側面、面對手機）；最後照真的用法走一遍（12/23）
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARM_MS, doneSoFar, FRONT_FULL, ghostAt, ghostRatio, hasShadow, isTempo, LOST_MS, periodOf, rateText, ShadowCoach, shadowLine, TEMPOS } from '../js/analysis/shadow.js';
import { repGauge } from '../js/analysis/depth-gauge.js';
import { Settled } from '../js/analysis/settled.js';
import { depthScale } from '../js/analysis/reps.js';
import { SQUAT_CONFIG } from '../js/analysis/squat.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { LUNGE_CONFIG, PUSHUP_CONFIG } from '../js/analysis/workouts.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { frontGhost, ghostFigure, standingBase } from '../js/ui/shadow-view.js';
import { demoLandmarks } from './helpers.mjs';
import { ease, FRAME, lunge, lyingAt, PHONES, pushup, shoot, squat, walk } from './person.mjs';
import { P } from '../js/skeleton/landmarks.js';

const near = (a, b, eps) => Math.abs(a - b) <= eps;
const T = TEMPOS.normal;
const CONFIG = { squat: SQUAT_CONFIG, lunge: LUNGE_CONFIG, pushup: PUSHUP_CONFIG };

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
    // 三種節奏：慢的每一段都比較長；快的一下 2.6 秒，和真人自己做的速度差不多
    assert.ok(periodOf(TEMPOS.slow) > periodOf(TEMPOS.normal) && periodOf(TEMPOS.normal) > periodOf(TEMPOS.fast));
    assert.ok(near(periodOf(TEMPOS.fast), 2.6, 1e-9));
    // 外面來的值先比對清單
    for (const bad of ['constructor', '__proto__', 'toString', '', null, 1]) assert.equal(isTempo(bad), false, String(bad));
});

test('你做到哪裡：側面和深度計同一把尺（站直 0、到位 1）；面對手機看屁股、肩膀剩幾成高；還沒擺好、看不出來是 null', () => {
    const out = (level, more = {}) => ({ value: 120, level, state: 'down', low: level, hip: null, promptKind: '', ...more });
    for (const [id, config] of Object.entries(CONFIG)) {
        const { top, good } = depthScale(config);   // 深蹲：大腿離水平幾度；弓箭步、伏地挺身：計次的角度
        for (const value of [top + 20, top, (top + good) / 2, good, good - 20]) {
            const { fill, raw, front } = doneSoFar(id, out(value), config), ring = repGauge(out(value), config, { down: '', up: '' }).fill;
            assert.ok(near(fill, ring, 0.05), id + ' ' + value + '°：' + fill + '／圈 ' + ring);
            assert.deepEqual([raw, front], [value, false]);
        }
        assert.equal(doneSoFar(id, out(top), config).fill, 0, '站直就是 0，不管膝蓋是 150° 還是 180°');
        assert.equal(doneSoFar(id, out(good), config).fill, 1);
        // 面對手機：屁股（肩膀）剩幾成高
        const front = ratio => doneSoFar(id, out(170, { hip: { ratio, low: false } }), config);
        assert.deepEqual([front(1).fill, front(FRONT_FULL[id]).fill, front(0.3).fill, front(1).front], [0, 1, 1, true]);
        assert.equal(front(null), null, '量不到屁股');
        // 還沒擺好姿勢、正面數不到、看不到角度
        for (const more of [{ off: true }, { state: 'wait' }, { promptKind: 'warn' }, { level: null }, { level: NaN }]) assert.equal(doneSoFar(id, out(120, more), config), null, JSON.stringify(more));
    }
    for (const id of ['plank', 'free', 'constructor', 'toString']) assert.equal(doneSoFar(id, out(120), SQUAT_CONFIG), null, id);
    assert.equal(doneSoFar('squat', null, SQUAT_CONFIG), null);
    assert.equal(doneSoFar('squat', out(120), null), null);
    assert.deepEqual(['plank', 'free', 'constructor'].map(hasShadow), [true, false, false]);
});

// 每秒 30 格餵給 ShadowCoach：userAt(秒) 是你從最高到最低走了幾成（null 是看不到人）；top、low 是這個人站直、蹲到底的角度
//   （深蹲是大腿離水平幾度；面對手機時是剩幾成高；
//   膝蓋彎到一半時屁股還沒降到一半，照示範動畫換算）
// 回傳每一格的結果和每一下的分數。每一下：角度離開站直到回來（網站的計次在 reps.js）
function play(userAt, { seconds = 30, tempo = 'normal', id = 'squat', top = 85, low = 2, front = false, still = () => true, counted = true } = {}) {
    const coach = new ShadowCoach(id, tempo), up = id === 'squat' ? 68 : CONFIG[id].up, frames = [], rates = [];   // 膝蓋 150° 時大腿離水平約 68°
    let start = null;
    for (let i = 0; i < seconds * 30; i++) {
        const t = 1000 + i * 1000 / 30, u = userAt(i / 30, frames), part = u === null ? 0 : front ? (1 - ghostRatio(id, u)) / (1 - ghostRatio(id, 1)) : u, raw = u === null ? null : top + (low - top) * part;
        const you = u === null ? null : doneSoFar(id, { value: raw, level: raw, state: 'down', hip: front ? { ratio: raw } : null }, CONFIG[id]);
        frames.push({ t, u, ...coach.update(t, you, still(i / 30)) });
        const down = u !== null && (front ? raw < 0.9 : raw < up);
        if (start === null && down) start = t;
        if (start !== null && u !== null && !down) {
            if (counted) rates.push(coach.rate(start, t));
            start = null;
        }
    }
    return { coach, frames, rates, scores: rates.map(r => r && r.score) };
}
// 第 2 秒開始照節奏做；lag：第一下之後每一下都比影子晚幾秒（第一下影子等你，所以第一下照樣對）；scale：只做到幾成
const follow = (lag = 0, tempo = T, scale = 1) => s => (s < 2 ? 0 : scale * ghostAt(Math.max(0, s - 2 - (s - 2 > periodOf(tempo) - tempo.top / 2 ? lag : 0)), tempo).depth);

// 看著影子做：第一下自己先往下，之後影子 lag 秒前在哪裡你就在哪裡；scale：只做到幾成
const chase = (lag = 0, scale = 1) => (s, seen) => {
    const g = seen[seen.length - 1 - Math.round(lag * 30)];
    return s < 2 ? 0 : scale * (g && g.running && s > 3 ? g.depth : ghostAt(s - 2, T).depth);
};

test('影子等你：站著時停在站直、不嗶；一往下影子就一起開始，從站直滑過去不用跳的；開始往下、往上各嗶一聲', () => {
    const { frames } = play(follow(), { seconds: 12 });
    const before = frames.filter(f => f.t < 3000 - 1);
    assert.ok(before.every(f => f.depth === 0 && !f.running && f.cue === null && f.ready), '還沒往下：影子不動');
    const first = frames.find(f => f.running);
    assert.equal(first.cue, 'down');
    const soon = frames.find(f => f.t >= first.t + 250);
    assert.ok(near(soon.depth, soon.u, 0.06), '0.25 秒後和你一樣深：' + soon.depth + ' / ' + soon.u);
    for (let i = 1; i < frames.length; i++) assert.ok(Math.abs(frames[i].depth - frames[i - 1].depth) < 0.14, '不會用跳的');
    // 兩下：每一下往下、往上各嗶一聲（第一下的「往下」是一開始那一聲）
    assert.deepEqual(frames.filter(f => f.cue).map(f => f.cue).slice(0, 4), ['down', 'up', 'down', 'up']);
});

test('還沒在起點停好，影子不會自己先動：走到定位、膝蓋一彎一直、停不到 0.8 秒；蹲到一半停著不算起點', () => {
    const quiet = r => assert.ok(r.frames.every(f => !f.running && f.cue === null));
    quiet(play(follow(), { seconds: 5, still: () => false }));                                       // 人還在移動
    quiet(play(s => 0.5 + 0.5 * Math.sin(s * 6), { seconds: 8, counted: false }));                   // 走路：一直在動
    quiet(play(s => (s < ARM_MS / 1000 - 0.2 ? 0 : 0.5), { seconds: 3 }));                           // 停得不夠久就往下
    quiet(play(s => (s < 3 ? 0.6 : 1), { seconds: 5 }));                                             // 蹲到一半停著（手撐膝蓋喘氣）
    quiet(play(() => null, { seconds: 3 }));
    // 中間沒停、連續做的人：網站數到一下之後，下一下影子就跟上
    const { frames } = play(s => ghostAt(s, { down: 0.6, hold: 0, up: 0.6, top: 0.3 }).depth, { seconds: 6 });
    const first = frames.find(f => f.running);
    assert.ok(first && first.t > 2200, '數到第一下之後才開始');
    // 手肘撐不直的人（142°，深度計上不是 0）：142° 就是他的起點，一樣等他往下
    const bent = play(follow(), { seconds: 8, id: 'pushup', top: 136, low: 90 });
    assert.ok(bent.frames.filter(f => f.t < 3000).every(f => !f.running) && bent.frames.some(f => f.running));
});

test('休息：影子做完一下、你都沒有跟，就停在站直等你，不會一直嗶；再往下又一起開始；看不到人 2.5 秒也停', () => {
    // 做兩下（10 秒），停 15 秒，再做
    const userAt = s => (s < 2 ? 0 : s < 12 ? ghostAt(s - 2, T).depth : s < 27 ? 0 : ghostAt(s - 27, T).depth);
    const { frames } = play(userAt, { seconds: 35 });
    const at = s => 1000 + s * 1000;
    assert.ok(frames.filter(f => f.t > at(12 + 4.6) && f.t < at(27)).every(f => !f.running && f.depth === 0 && !f.cue), '多做一下就停');
    assert.equal(frames.filter(f => f.t > at(11.5) && f.t < at(27) && f.cue).length, 2, '那一下往下、往上各一聲');
    assert.ok(frames.find(f => f.t > at(27) && f.running).cue === 'down');
    const gone = play(s => (s < 6 ? follow()(s) : null), { seconds: 12 }).frames;
    assert.ok(gone.filter(f => f.t > at(6) + LOST_MS + 50).every(f => !f.running) && gone.find(f => f.t > at(7)).running);
});

test('同步分：照節奏 100 分；慢 0.3 秒以內不扣（鏡頭、AI、聽到嗶聲反應）；越慢越低，寫得出慢幾秒；只蹲一半叫他再低一點；兩倍速度很低', () => {
    const avg = list => list.reduce((a, b) => a + b, 0) / list.length;
    for (const front of [false, true]) {
        const view = front ? { front, top: 1, low: 0.5 } : {}, name = front ? '面對手機：' : '側面：';
        const exact = play(follow(), view);
        assert.ok(exact.scores.length >= 5 && exact.scores.every(s => s >= 98), name + exact.scores);
        assert.ok(exact.rates.every(r => Math.abs(r.late) <= 0.1 && !r.shallow));
        const lag = s => play(s < 0 ? follow(s) : chase(s), view).rates.slice(1);
        assert.ok(lag(0.3).every(r => r.score >= 95), name + '慢 0.3 秒 ' + lag(0.3).map(r => r.score));
        assert.ok(lag(0.6).every(r => r.score >= 70 && r.score <= 90 && near(r.late, 0.6, 0.11)), name + '慢 0.6 秒 ' + JSON.stringify(lag(0.6)));
        assert.ok(lag(1).every(r => r.score >= 35 && r.score <= 60), name + '慢 1 秒 ' + lag(1).map(r => r.score));
        assert.ok(lag(-0.5).every(r => r.late <= -0.3), name + '快 0.5 秒 ' + lag(-0.5).map(r => r.late));
        const twice = play(s => (s < 2 ? 0 : ghostAt((s - 2) * 2, T).depth), view);
        assert.ok(avg(twice.scores) < 50 && twice.rates.every(r => !r || (r.pace === 'fast' && r.late === null)), name + '兩倍速度 ' + JSON.stringify(twice.rates));
    }
    // 影子選「快」、你做得很慢
    const crawl = play(follow(0, TEMPOS.slow), { tempo: 'fast', seconds: 40 }).rates.filter(Boolean);
    assert.ok(crawl.length >= 3 && crawl.every(r => r.pace === 'slow'), JSON.stringify(crawl));
    // 只蹲到一半（大腿還差 40 幾度）：節奏對，但是叫他再低一點
    const half = play(chase(0.2, 0.5)).rates.slice(1);
    assert.ok(half.length >= 4 && half.every(r => r.shallow && r.score >= 45 && r.score <= 75 && rateText(r).endsWith('再低一點')), '只蹲一半：' + JSON.stringify(half));
    const close = play(chase(0.2, 0.9)).rates.slice(1);
    assert.ok(close.every(r => !r.shallow && r.score >= 90 && r.score < 98), '差一點點：' + JSON.stringify(close));
    const slow = play(follow(0, TEMPOS.slow), { tempo: 'slow', seconds: 40 }).scores;
    assert.ok(slow.length >= 4 && slow.every(s => s >= 98), '慢的節奏照做：' + slow);
    // 每個人站直、蹲到底的角度不一樣，跟得上就是高分（12/23 以前手肘撐直 142° 的人跟得剛好也只有 60 幾分）
    for (const [id, top, low] of [['pushup', 142, 80], ['pushup', 175, 92], ['squat', 75, -15], ['lunge', 178, 82]]) {
        const { scores } = play(chase(0.2), { id, top, low });
        assert.ok(scores.length >= 4 && scores.slice(2).every(s => s >= 90), id + ' ' + top + '～' + low + '°：' + scores);
    }
});

test('同步分不算的時候：影子沒在帶、格子太少、時間壞掉、棒式', () => {
    const coach = new ShadowCoach('squat', 'normal');
    assert.equal(coach.rate(1000, 5000), null, '影子還沒開始');
    for (const [a, b] of [[NaN, 5000], [5000, 1000], [3000, 3000], [null, 5000]]) assert.equal(coach.rate(a, b), null, a + ',' + b);
    // 看不到人的格子不記；壞掉的當作看不到
    for (let i = 0; i < 40; i++) coach.update(1000 + i * 33, i % 2 ? null : { fill: NaN, raw: 100 });
    assert.equal(coach.rate(1000, 2000), null);
    // 做到一半影子才開始帶：這一下不打分
    const late = play(follow(), { seconds: 7 }).coach;
    assert.equal(late.rate(1000, 4000), null);
    const plank = new ShadowCoach('plank', 'normal');
    assert.deepEqual(plank.update(1000, { fill: 0.5, raw: 100 }), { depth: 0, phase: 'hold', cue: null, running: false, front: false, ready: true }, '棒式：影子停在一直線');
    assert.equal(plank.rate(0, 5000), null);
    assert.equal(new ShadowCoach('free', 'normal').update(1000, { fill: 0.5, raw: 100 }), null, '自由模式沒有影子');
    // 節奏被改壞：用標準
    assert.equal(new ShadowCoach('squat', 'constructor').tempoId, 'normal');
});

test('提示那一行：只說一件最要緊的事；秒數無條件捨去', () => {
    assert.equal(rateText(null), '');
    assert.equal(rateText({ score: 96, late: 0.35, shallow: false }), '跟練 96 分');
    assert.equal(rateText({ score: 74, late: 0.65, shallow: false }), '跟練 74 分 · 慢 0.6 秒');
    assert.equal(rateText({ score: 70, late: -0.45, shallow: false }), '跟練 70 分 · 快 0.4 秒');
    assert.equal(rateText({ score: 60, late: 0.9, pace: '', shallow: true }), '跟練 60 分 · 再低一點');
    assert.equal(rateText({ score: 30, late: null, pace: 'fast', shallow: false }), '跟練 30 分 · 做太快了');
    assert.equal(rateText({ score: 40, late: null, pace: 'slow', shallow: false }), '跟練 40 分 · 做太慢了');
});

test('總結那一句：平均、最好、最差、大多慢幾秒；一下只寫平均；沒有分數不顯示；壞掉的不算', () => {
    assert.equal(shadowLine([]), '');
    assert.equal(shadowLine(null), '');
    assert.equal(shadowLine([{ n: 1, score: 88 }]), '影子跟練（標準節奏）：同步平均 88 分');
    assert.equal(shadowLine([{ n: 1, score: 90 }, { n: 2, score: 95 }, { n: 3, score: 71 }], 'slow'),
        '影子跟練（慢節奏）：同步平均 85 分，最好第 2 下 95 分、最差第 3 下 71 分');
    assert.equal(shadowLine([{ n: 1, score: 80 }, { n: 'x', score: 10 }, { n: 2, score: NaN }, null], 'toString'), '影子跟練（標準節奏）：同步平均 80 分');
    // 每一下都一樣：不寫「最好第 1 下 99 分、最差第 1 下 99 分」
    assert.equal(shadowLine([{ n: 1, score: 99 }, { n: 2, score: 99 }, { n: 3, score: 99 }]), '影子跟練（標準節奏）：同步平均 99 分，每一下都是 99 分');
    assert.equal(shadowLine([{ n: 1, score: 95, late: 0.1 }, { n: 2, score: 70, late: 0.65 }, { n: 3, score: 72, late: 0.6 }]),
        '影子跟練（標準節奏）：同步平均 79 分，最好第 1 下 95 分、最差第 2 下 70 分；大多比影子慢 0.6 秒');
    assert.equal(shadowLine([{ n: 1, score: 70, late: -0.5, pace: '' }]), '影子跟練（標準節奏）：同步平均 70 分；大多比影子快 0.5 秒');
    assert.equal(shadowLine([{ n: 1, score: 40, late: null, pace: 'fast' }, { n: 2, score: 40, late: null, pace: 'fast' }, { n: 3, score: 40, late: 0.6, pace: '' }]),
        '影子跟練（標準節奏）：同步平均 40 分，每一下都是 40 分；大多做得比影子快很多');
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

test('面對手機的影子：站著時和你重疊；往下時腳不動、屁股往下，和真的蹲下去一樣低；腳（手）沒拍到就不畫', () => {
    const W = FRAME.w, H = FRAME.h, view = (pose, at) => shoot(pose, at, PHONES.椅子上).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
    const mid = (points, k) => (points[P['LEFT_' + k]].y + points[P['RIGHT_' + k]].y) / 2 * H;
    for (const [id, top, low, feet, part] of [['squat', squat(), squat({ knee: 60 }), 'ANKLE', 'HIP'], ['pushup', pushup(), pushup({ bend: 1 }), 'WRIST', 'SHOULDER']]) {
        const at = id === 'pushup' ? lyingAt(2.6, 90) : { x: 0, z: 2.8, yaw: 90 }, stand = view(top, at), down = view(low, at), base = standingBase(id, stand, W, H);
        const figure = d => frontGhost(id, d, base), heights = f => f.lines.flat().map(q => q[1]);
        const partY = f => (id === 'pushup' ? (f.lines[0][0][1] + f.lines[0][1][1]) / 2 : (f.lines[0][1][1] + f.lines[1][1][1]) / 2), tall = Math.abs(mid(stand, feet) - mid(stand, part));
        assert.ok(near(partY(figure(0)), mid(stand, part), 1), id + '：站著時和你重疊');
        assert.ok(near(partY(figure(1)), mid(down, part), 0.12 * tall), id + '：最低點和真的做到位差不到一成：' + partY(figure(1)) + ' / ' + mid(down, part));
        assert.ok(near(partY(figure(1)) - partY(figure(0)), tall * (1 - ghostRatio(id, 1)), 0.01), '畫出來的和算分用的一樣');
        assert.ok(near(Math.max(...heights(figure(1))), Math.max(...heights(figure(0))), 0.01), id + '：腳（手）不動');
        assert.ok(figure(1).head[1] > figure(0).head[1] + 0.1 * tall && figure(1).headR > 3);
        const blind = stand.map((q, i) => (i === P['LEFT_' + feet] ? { ...q, visibility: 0.1 } : q));
        assert.equal(standingBase(id, blind, W, H), null);
    }
    assert.ok(frontGhost('lunge', 1, standingBase('lunge', view(squat(), { x: 0, z: 2.8, yaw: 90 }), W, H)).lines.length === 4);
    for (const bad of ['plank', 'free', 'constructor']) assert.equal(frontGhost(bad, 0.5, standingBase('squat', view(squat(), { x: 0, z: 2.8, yaw: 90 }), W, H)), null);
    assert.equal(frontGhost('squat', 0.5, null), null);
    assert.equal(standingBase('squat', [], W, H), null);
});

// 照真的用法：按開始 → 走到定位（伏地挺身再趴下去）→ 停一下 → 自己先往下第一下 → 之後看著影子做（慢 lag 秒）
//   12/23 以前伏地挺身趴下去的時候影子就自己先動、先嗶，48 種走法 48 種都是
//   split：弓箭步先跨好前後腳，在原地上下（分腿蹲），站好時屁股就比走過來時低一成
function real(id, { yaw, settle, split = false, lag = 0.25, d = 2.8, phone = '椅子上', n = 3, fps = 15 }) {
    const lying = id === 'pushup', place = lying ? lyingAt(d, yaw) : { x: 0, z: d, yaw }, near0 = { x: -0.15, z: 0.5 }, walkS = Math.hypot(place.x - near0.x, place.z - near0.z) / 1.1;
    const away = Math.atan2(-(place.z - near0.z), place.x - near0.x) * 180 / Math.PI, down = lying ? 1.6 : 0.7, ready = 1 + walkS + down;
    const pose = { squat: v => squat({ knee: 176 - 116 * v }), lunge: v => lunge({ u: v, step: split ? 1 : v }), pushup: v => pushup({ bend: v }) }[id];
    const pipeline = new PosePipeline(), tracker = new WorkoutTracker(id), coach = new ShadowCoach(id, 'normal'), settled = new Settled(), seen = [], rates = [];
    let begin = null, startedAt = null;
    for (let i = 0; i / fps < ready + settle + n * 5 + 2; i++) {
        const t = i / fps;
        let now = pose(0), at = place;
        if (t < 1) at = { ...near0, yaw: 90 };
        else if (t < 1 + walkS) [now, at] = [walk((t - 1) * 6), { x: near0.x + (place.x - near0.x) * (t - 1) / walkS, z: near0.z + (place.z - near0.z) * (t - 1) / walkS, yaw: away }];
        else if (t < ready) {
            const u = (t - 1 - walkS) / down;
            // 趴下去：蹲下、手撐到地上、往後踩，手肘會彎
            if (lying) now = u < 0.5 ? squat({ knee: 176 - 150 * u }) : pushup({ bend: 1.4 - 1.4 * ease(2 * u - 1) });
            else [now, at] = [squat(), { ...place, yaw: away + (((yaw - away + 540) % 360) - 180) * u }];
        } else if (t >= ready + settle) {
            begin ??= t;
            const g = seen[seen.length - 1 - Math.round(lag * fps)], own = ghostAt(t - begin, T).depth;
            now = pose(g && g.running && t > begin + 0.5 ? g.depth : own);
        }
        const lm = shoot(now, at, PHONES[phone]).map(([x, y, z, visibility]) => ({ x, y, z, visibility })), p = pipeline.process(lm, t * 1000, FRAME.w, FRAME.h), { count } = tracker.update(p, t * 1000);
        const g = coach.update(t * 1000, doneSoFar(id, count, tracker.counter.config), settled.update(p, t * 1000));
        seen.push(g);
        if (g.running && startedAt === null) startedAt = t;
        if (count.rep) rates.push(coach.rate(count.rep.start * 1000, count.rep.end * 1000));
    }
    return { begin, startedAt, rates };
}
test('真的用法：走到定位、趴下去時影子不會自己先動；之後看著影子做都有 80 分以上（側面、面對手機）', () => {
    const wrong = [];
    const cases = ['squat', 'lunge', 'pushup'].flatMap(id => [0, 180, 90, 60].flatMap(yaw => [1.5, 4].map(settle => [id, { yaw, settle }])));
    for (const yaw of [90, 60, 0]) for (const phone of ['椅子上', '桌上']) cases.push(['lunge', { yaw, settle: 3, d: 3.5, phone, split: true }]);
    for (const [id, how] of cases) {
        const { begin, startedAt, rates } = real(id, how), name = id + ' ' + JSON.stringify(how);
        if (startedAt === null || startedAt < begin) wrong.push(name + '：人 ' + begin.toFixed(1) + ' 秒開始，影子 ' + (startedAt === null ? '沒動' : startedAt.toFixed(1)));
        const scores = rates.slice(1).map(r => r && r.score);
        if (scores.length < 2 || scores.some(s => s === null || s < 80)) wrong.push(name + '：' + scores);
    }
    assert.deepEqual(wrong, []);
});
