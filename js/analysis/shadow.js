// 影子跟練（12/1）：鏡頭畫面上一個發光的「影子」照固定的節奏做標準動作（示範動畫 js/ui/demo.js 的姿勢），使用者跟著做，
// 每一下打「同步分」：這一下你的深度和影子的深度平均差多少
// 為什麼：以前 AI 都是做完才說哪裡不對；跟著影子做，下去多快、停多久、蹲多深，做的當下就有樣子可以對
// 這裡只有時間和分數的算法（node 測試：tests/shadow.test.mjs）；影子怎麼對齊身體、怎麼畫在 js/ui/shadow-view.js，
// 開關和節奏在鏡頭畫面的示範視窗（js/ui/shadow-panel.js），接進每一格在 js/pages/main.js
//
// 影子什麼時候開始：使用者一往下（深度 START_DEPTH 以上），影子就從同一個深度一起開始，之後照節奏一下接一下帶
//   不讓影子自己先開始：人站在 2～3 公尺外、不一定看得到螢幕，影子先動的話第一下就對不上，分數會冤枉
//   停下來休息（兩個節奏的時間都沒有往下）：影子回到站直等，下一次往下再一起開始
// 深度：0 是起始姿勢、1 是最低點，和示範動畫一樣；使用者的深度用計次的那個角度換算（深蹲的膝蓋、伏地挺身的手肘、弓箭步兩腳膝蓋大的那個），
//   換算的兩端就是示範動畫起始和最低點的角度，所以影子蹲到哪裡，你的角度也要到那裡
// 棒式：沒有節奏，影子停在標準的一直線（看身體有沒有塌、有沒有翹），不打分

import { POSES, angleAt } from '../ui/demo.js';

// 節奏（秒）：往下、最低點停、往上、起始姿勢停
// 慢：重量訓練常說的「3-1-2-1」，離心（往下）慢一點比較好控制，給初學者；
// 標準：下去 2 秒、起來 1.5 秒；快：和鏡頭畫面示範動畫的速度一樣（demo.js：1.3、0.4、1.3、0.6）
export const TEMPOS = {
    slow: { name: '慢', down: 3, hold: 1, up: 2, top: 1 },
    normal: { name: '標準', down: 2, hold: 0.5, up: 1.5, top: 1 },
    fast: { name: '快', down: 1.3, hold: 0.4, up: 1.3, top: 0.6 }
};
export const TEMPO_IDS = Object.keys(TEMPOS);
// 外面來的值（localStorage、選單）先比對清單，不直接拿去查物件（'constructor' 這種名字查得到東西）
export const isTempo = id => TEMPO_IDS.includes(id);
export const periodOf = tempo => tempo.down + tempo.hold + tempo.up + tempo.top;

// 有影子的動作：三個計次的動作有節奏；棒式只有姿勢（不打分）
export const SHADOW_WORKOUTS = ['squat', 'lunge', 'pushup', 'plank'];
export const TIMED_WORKOUTS = ['squat', 'lunge', 'pushup'];
export const hasShadow = id => SHADOW_WORKOUTS.includes(id);

// 往下、往上用的速度曲線：開始和結束慢、中間快（和示範動畫一樣，demo.js 的 ease）
const ease = t => t * t * (3 - 2 * t);
// ease 的反函數（0～1）：從深度算出影子往下走了多久（使用者往下到一半才開始時，影子從同一個深度接著走）
function unease(y) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (ease(mid) < y) lo = mid;
        else hi = mid;
    }
    return (lo + hi) / 2;
}

// 影子在一個節奏裡 seconds 秒時的深度和階段：'down' 往下、'hold' 最低點停、'up' 往上、'top' 起始姿勢停
export function ghostAt(seconds, tempo) {
    const period = periodOf(tempo);
    let t = ((seconds % period) + period) % period;
    const cycle = Math.floor(seconds / period);
    if (t < tempo.down) return { depth: ease(t / tempo.down), phase: 'down', cycle };
    t -= tempo.down;
    if (t < tempo.hold) return { depth: 1, phase: 'hold', cycle };
    t -= tempo.hold;
    if (t < tempo.up) return { depth: 1 - ease(t / tempo.up), phase: 'up', cycle };
    return { depth: 0, phase: 'top', cycle };
}

// 深度換算的兩端：示範動畫起始（depth 0）和最低點（depth 1）時，計次看的那個角度
// 弓箭步：計次看兩腳膝蓋大的那個（workouts.js 的 lungeKnee），這裡也一樣
function countedAngle(id, depth) {
    const pose = POSES[id](depth);
    if (id === 'lunge') {
        const [hip, kneeF, front] = [pose.lines[0][1], pose.lines[0][2], pose.lines[0][3]];
        const [kneeB, back] = [pose.lines[1][1], pose.lines[1][2]];
        return Math.max(angleAt(hip, kneeF, front), angleAt(hip, kneeB, back));
    }
    const { at, from, to } = pose.angle;
    return angleAt(from, at, to);
}
export const DEPTH_RANGE = Object.fromEntries(TIMED_WORKOUTS.map(id => [id, { top: countedAngle(id, 0), bottom: countedAngle(id, 1) }]));

// 計次的角度 → 深度（0～1）：比示範動畫起始還直算 0、比最低點還深算 1（蹲得比標準深不扣分）；不是數字、沒有這個動作回傳 null
export function depthOfAngle(id, angle) {
    if (!TIMED_WORKOUTS.includes(id) || typeof angle !== 'number' || !Number.isFinite(angle)) return null;
    const { top, bottom } = DEPTH_RANGE[id];
    return Math.min(1, Math.max(0, (top - angle) / (top - bottom)));
}

export const START_DEPTH = 0.15;   // 往下到這個深度影子才一起開始：站直時角度本來就會晃幾度；深蹲 0.15 約 12°（168° → 156°），還沒到計次「彎下去」的 140°
export const MOVE_DEPTH = 0.3;     // 有在跟：這段時間有往下到這個深度（約蹲到一半的三分之一）
export const IDLE_PERIODS = 2;     // 兩個節奏都沒有往下到 MOVE_DEPTH：休息了，影子回到站直等
const KEEP_MS = 30000;             // 記住最近 30 秒每一格的深度（一下最多約 8 秒，算分夠用）
// 分數：這一下每一格「你的深度 − 影子的深度」平均差多少；差 0 是 100 分，平均差 0.7 個深度（FULL_MISS）以上是 0 分
// 12/1 用合成的深蹲試算（標準節奏，tests/shadow.test.mjs 有同樣的情況）：照節奏做 100 分；每一下慢 0.2 秒（看到影子才跟著動，
// 一般人的反應時間）85～87 分；慢 0.5 秒 63～69 分；只蹲到一半 48～50 分；用兩倍的速度做 15～59 分。
// 0.5（半個深度就 0 分）試過太嚴：慢 0.2 秒只有 78 分，好好跟著做的人也拿不到 80
export const FULL_MISS = 0.7;
export const MIN_SAMPLES = 5;      // 這一下影子帶的格子不到 5 格（例如做到一半才打開）：不打分

export class ShadowCoach {
    constructor(workoutId, tempoId) {
        this.workoutId = hasShadow(workoutId) ? workoutId : null;
        this.timed = TIMED_WORKOUTS.includes(workoutId);
        this.tempo = TEMPOS[isTempo(tempoId) ? tempoId : 'normal'];
        this.tempoId = isTempo(tempoId) ? tempoId : 'normal';
        this.period = periodOf(this.tempo) * 1000;
        this.reset();
    }

    reset() {
        this.startAt = null;      // 影子這一輪從什麼時候開始（毫秒）；null 是在站直等
        this.lastMoveAt = null;   // 最近一次往下到 MOVE_DEPTH 的時間
        this.phase = 'top';
        this.samples = [];        // { t, user, ghost }：影子在帶的格子
    }

    // 每一格：nowMs 時間，userDepth 你現在的深度（0～1，看不到人是 null）
    // 回傳 { depth（影子的深度）, phase, cue（這一格影子剛開始往下 'down'、剛開始往上 'up'，其他 null）, running（影子在帶）}
    update(nowMs, userDepth) {
        if (!this.workoutId) return null;
        if (!this.timed) return { depth: 0, phase: 'hold', cue: null, running: false };
        const user = typeof userDepth === 'number' && Number.isFinite(userDepth) ? userDepth : null;
        if (user !== null && user >= MOVE_DEPTH) this.lastMoveAt = nowMs;
        // 在等：一往下就從同一個深度一起開始
        if (this.startAt === null) {
            if (user === null || user < START_DEPTH) return { depth: 0, phase: 'top', cue: null, running: false };
            this.startAt = nowMs - unease(Math.min(user, 0.99)) * this.tempo.down * 1000;
            this.lastMoveAt = nowMs;
            this.phase = 'down';
            this.record(nowMs, user, ghostAt((nowMs - this.startAt) / 1000, this.tempo).depth);
            return { depth: ghostAt((nowMs - this.startAt) / 1000, this.tempo).depth, phase: 'down', cue: 'down', running: true };
        }
        // 休息了（看不到人或兩個節奏都沒有往下）：影子回到站直等
        if (this.lastMoveAt === null || nowMs - this.lastMoveAt > IDLE_PERIODS * this.period) {
            this.startAt = null;
            this.phase = 'top';
            return { depth: 0, phase: 'top', cue: null, running: false };
        }
        const g = ghostAt((nowMs - this.startAt) / 1000, this.tempo);
        const cue = g.phase !== this.phase && (g.phase === 'down' || g.phase === 'up') ? g.phase : null;
        this.phase = g.phase;
        if (user !== null) this.record(nowMs, user, g.depth);
        return { depth: g.depth, phase: g.phase, cue, running: true };
    }

    record(t, user, ghost) {
        this.samples.push({ t, user, ghost });
        while (this.samples.length && t - this.samples[0].t > KEEP_MS) this.samples.shift();
    }

    // 一下做完：startMs、endMs 是這一下開始、結束的時間（毫秒，和 update 的時間同一個鐘）
    // 回傳 0～100 的同步分；影子這段時間沒在帶、格子太少、時間不對回傳 null
    scoreRep(startMs, endMs) {
        if (!this.timed || !Number.isFinite(startMs) || !Number.isFinite(endMs) || !(endMs > startMs)) return null;
        const inside = this.samples.filter(s => s.t >= startMs && s.t <= endMs);
        if (inside.length < MIN_SAMPLES) return null;
        const miss = inside.reduce((sum, s) => sum + Math.abs(s.user - s.ghost), 0) / inside.length;
        return Math.round(100 * Math.max(0, 1 - miss / FULL_MISS));
    }
}

// 總結那一句：scores 是 [{ n（第幾下）, score }]；沒有分數回傳 ''（不顯示）
// 「影子跟練（標準節奏）：同步平均 86 分，最好第 2 下 95 分、最差第 5 下 71 分」；只有一下時不寫最好最差；
// 每一下都一樣時寫「每一下都是 99 分」（不寫「最好第 1 下 99 分、最差第 1 下 99 分」）
export function shadowLine(scores, tempoId = 'normal') {
    const list = Array.isArray(scores) ? scores.filter(s => s && Number.isInteger(s.n) && Number.isFinite(s.score)) : [];
    if (!list.length) return '';
    const average = Math.round(list.reduce((sum, s) => sum + s.score, 0) / list.length);
    const tempo = TEMPOS[isTempo(tempoId) ? tempoId : 'normal'];
    let line = '影子跟練（' + tempo.name + '節奏）：同步平均 ' + average + ' 分';
    if (list.length > 1) {
        const best = list.reduce((a, b) => (b.score > a.score ? b : a));
        const worst = list.reduce((a, b) => (b.score < a.score ? b : a));
        line += best.score === worst.score ? '，每一下都是 ' + best.score + ' 分'
            : '，最好第 ' + best.n + ' 下 ' + best.score + ' 分、最差第 ' + worst.n + ' 下 ' + worst.score + ' 分';
    }
    return line;
}
