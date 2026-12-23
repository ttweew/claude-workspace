// 影子跟練（12/1）：鏡頭畫面上一個發光的「影子」照固定的節奏做標準動作（示範動畫 js/ui/demo.js 的姿勢），使用者跟著做，
// 每一下打「同步分」：這一下你做的和影子差多少，差在哪（慢了幾秒、不夠低）
// 為什麼：以前 AI 都是做完才說哪裡不對；跟著影子做，下去多快、停多久、蹲多深，做的當下就有樣子可以對
// 這裡只有時間和分數的算法（node 測試：tests/shadow.test.mjs）；影子怎麼對齊身體、怎麼畫在 js/ui/shadow-view.js，
// 開關和節奏在鏡頭畫面的示範視窗（js/ui/shadow-panel.js），接進每一格在 js/pages/main.js
//
// 12/23 用模擬的人照真的用法走一遍（走到定位、趴下去、再開始做），也用真人的錄影看，改了四件事（docs/mmfit.md「影子跟練」）：
//   1. 你在起點停好（ARM_MS）、再往下，影子才從同一個深度一起開始。以前角度一彎就開始：伏地挺身趴下去的時候手肘會彎，
//      48 種走法 48 種影子都自己先動、先嗶，真的要做第一下時早就對不上了
//   2. 你做到哪裡和深度計（depth-gauge.js）同一把尺：站直是 0、到位是 1。以前從示範動畫的 164° 開始量，
//      真人的手肘撐直多半是 140～160°，還沒動就算下去了一兩成，跟得剛剛好也要扣分
//   3. 面對手機也能跟（跟練要看螢幕，很自然會面對它）：角度量不準，改看屁股（伏地挺身是肩膀）往下多少，和正面計次一樣
//   4. 分數不扣延遲：鏡頭、AI、平滑加起來就慢 0.1 秒以上，聽到嗶聲再反應又要 0.2 秒，都不是你慢（LATE_MS）
// 影子帶著的時候你停下來休息：它自己做完這一下就停在站直等你，不會一直嗶
// 棒式：沒有節奏，影子停在標準的一直線（看身體有沒有塌、有沒有翹），不打分

import { POSES, angleAt } from '../ui/demo.js';
import { depthScale } from './reps.js';

// 節奏（秒）：往下、最低點停、往上、起始姿勢停
// 慢：重量訓練常說的「3-1-2-1」，離心（往下）慢一點比較好控制，給初學者；
// 標準：下去 2 秒、起來 1.5 秒；
// 快：一下 2.6 秒，和真人自己做的速度差不多（MM-Fit、Mendeley 每一下 1.3～2.9 秒）。12/23 以前是 3.6 秒，選「快」的人還是覺得慢
export const TEMPOS = {
    slow: { name: '慢', down: 3, hold: 1, up: 2, top: 1 },
    normal: { name: '標準', down: 2, hold: 0.5, up: 1.5, top: 1 },
    fast: { name: '快', down: 1, hold: 0.2, up: 1, top: 0.4 }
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

// 示範動畫在深度 depth 時，判斷深度看的那個數字（reps.js 的 depthScale）
// 深蹲：大腿離水平幾度（squat.js）；弓箭步：兩腳膝蓋大的那個（workouts.js 的 lungeKnee）
function countedAngle(id, depth) {
    const pose = POSES[id](depth);
    if (id === 'squat') {
        const [, hip, knee] = pose.lines[0];
        return Math.atan2(knee[1] - hip[1], Math.abs(hip[0] - knee[0])) * 180 / Math.PI;
    }
    if (id === 'lunge') {
        const [hip, kneeF, front] = [pose.lines[0][1], pose.lines[0][2], pose.lines[0][3]];
        const [kneeB, back] = [pose.lines[1][1], pose.lines[1][2]];
        return Math.max(angleAt(hip, kneeF, front), angleAt(hip, kneeB, back));
    }
    const { at, from, to } = pose.angle;
    return angleAt(from, at, to);
}

// ---------- 你做到哪裡、影子做到哪裡：同一把尺（0 站直、1 到位） ----------

const clamp = x => Math.min(1, Math.max(0, x));
// 面對手機時的兩端：屁股離腳踝（伏地挺身是肩膀離手）剩站直時的幾成
//   full：弓箭步、伏地挺身：模擬的人（tests/person.mjs）面對手機到位時剩 0.50、0.66，示範動畫 0.64、0.72，取比較寬的那一個；
//     真人（MM-Fit、Mendeley 正面拍的 1,000 多下）9 成都做到弓箭步 0.51、伏地挺身 0.55 以下
//   深蹲 12/23 照真人改：Mendeley 側面、正面兩支手機同時拍的 368 下，側面看到大腿平行（差 5° 以內）的那幾下，
//     正面看屁股剩 0.46（中間值），四分之三在 0.52 以下，取寬一點 0.55。兩邊的關係很鬆（相關 0.4～0.5），所以正面還是不判斷深度
const FRONT_TOP = 0.95;
export const FRONT_FULL = { squat: 0.55, lunge: 0.64, pushup: 0.72 };

// 示範動畫在深度 d 時：判斷深度的那個數字、屁股（伏地挺身是肩膀）剩站直時的幾成高。先算好 101 格（每一格、每一下都要查很多次）
const heightOf = (id, d) => {
    const lines = POSES[id](d).lines;
    return id === 'pushup' ? lines[1][2][1] - lines[1][0][1] : lines[0][3][1] - lines[0][1][1];   // 手 − 肩膀、腳踝 − 屁股（y 往下是正的）
};
const STEPS = 100;
const SHAPES = Object.fromEntries(TIMED_WORKOUTS.map(id => [id, Array.from({ length: STEPS + 1 }, (_, i) => (
    { angle: countedAngle(id, i / STEPS), ratio: heightOf(id, i / STEPS) / heightOf(id, 0) }))]));
function shapeAt(id, depth, key) {
    const x = clamp(depth) * STEPS, i = Math.min(STEPS - 1, Math.floor(x)), a = SHAPES[id][i][key], b = SHAPES[id][i + 1][key];
    return a + (b - a) * (x - i);
}
// 影子在深度 depth 時，面對手機看，屁股（肩膀）剩站直時的幾成高（畫正面的影子用）
export const ghostRatio = (id, depth) => shapeAt(id, depth, 'ratio');

const fillOfLevel = (level, { top, good }) => clamp((top - level) / (top - good));
const fillOfRatio = (id, ratio) => clamp((FRONT_TOP - ratio) / (FRONT_TOP - FRONT_FULL[id]));

// 計次這一格的結果（RepCounter.update 的回傳）→ 你做到哪裡 { fill（0～1）, raw（out.level，或剩幾成高；越小越低）, front（看屁股、肩膀量的）}
// 還沒擺好姿勢（伏地挺身還站著、還沒站直）、看不出來：null
//   config：計次用的門檻（counter.config，含個人校正過的），和深度計一樣
export function doneSoFar(id, out, config) {
    if (!TIMED_WORKOUTS.includes(id) || !out || !config) return null;
    if (out.hip) return Number.isFinite(out.hip.ratio) ? { fill: fillOfRatio(id, out.hip.ratio), raw: out.hip.ratio, front: true } : null;
    if (out.promptKind === 'warn' || out.off || out.state === 'wait' || !Number.isFinite(out.level)) return null;
    return { fill: fillOfLevel(out.level, depthScale(config)), raw: out.level, front: false };
}

// ---------- 影子的教練 ----------

export const ARM_MS = 800;         // 在起點停這麼久，影子才準備好（走路時膝蓋伸直的時間不到這麼久）
const STILL_FILL = 0.12;           // 停著：這段時間上下不超過這麼多
const REST_FILL = 0.4;             // 停在最低點不算起點
// 從停著的地方再往下這麼多，影子一起開始（側面：深蹲約 7°）
//   面對手機要多一點：剛走到定位、或跨好前後腳準備做分腿蹲時，屁股比計次記的「站直」低一成多，那還不是開始做
export const START_FILL = 0.12, START_FILL_FRONT = 0.35;
const READY_FILL = 0.06;           // 離起點不到這麼多：算站直
export const MOVE_FILL = 0.3;      // 這一下有在跟：有做到這麼低
const GAP_MS = 300;                // AI 漏掉幾格：照樣算停著
export const LOST_MS = 2500;       // 這麼久看不到你（走開了、轉成別的姿勢）：影子回到站直等
const KEEP_MS = 15000;             // 記住最近 15 秒每一格（一下最多約 8 秒，算分夠用）
const SLEW = 4;                    // 影子剛開始時從站直滑到你的深度，每秒最多動這麼多（自己做的時候最快 1.5），不會用跳的
// 分數 = 節奏 × 深度
//   節奏：把你這一下從最高到最低當作 0～1，每一格和影子平均差多少。看自己的最高、最低，不看角度本身：每個人站直、蹲到底的角度不一樣，
//     手機斜一點拍角度也會變小，那些都不是節奏。平均差 FULL_MISS 以上是 0 分
//     EARLY_MS～LATE_MS：把影子的時間前後挪一點，用最合的那一個算。鏡頭到 AI 約 0.1～0.15 秒、平滑 0.05 秒、聽到嗶聲反應 0.15～0.2 秒
//   深度：到位不扣；沒到位照深度計那一圈填了幾成，最多扣到剩 DEPTH_BASE
//   照節奏做、慢 0.35 秒以內 100 分；慢 0.5 秒約 90、0.6 秒約 80、1 秒約 50；節奏對、只蹲到 112° 約 80、130° 約 60；用兩倍的速度做約 40
const EARLY_MS = -100, LATE_MS = 350, LAG_STEP = 50;
export const FULL_MISS = 0.6;
const NOISE = 0.03;                // 骨架本來就會晃，平均差這麼多以內不扣
const DEPTH_BASE = 0.4;
const BEFORE_MS = 800, AFTER_MS = 400;   // 最高的地方往前後多看一點：這一下是從離開站直那一刻才開始算的
export const MIN_SAMPLES = 5;      // 這一下影子帶的格子不到 5 格（例如做到一半才打開）：不打分
const COVER = 0.6;                 // 影子帶到這一下的時間不到這麼多：不打分
// 差在哪：找得比分數寬（最多慢 1.2 秒、快 0.8 秒），差這麼多才寫出來
const FIND_EARLY = -800, FIND_LATE = 1200;
const SLOW_S = 0.4, QUICK_S = 0.3, SHALLOW = 0.8;
// 快慢差太多（低的那一半停留的時間不到影子的 0.6 倍、超過 1.6 倍）：是速度不一樣，前後挪幾秒都對不上，不寫「慢幾秒」
const FAST_PACE = 0.6, SLOW_PACE = 1.6;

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
        this.samples = [];        // 最近看得到你的格子 { t, fill, raw, front, startAt（影子這一輪開始的時間；影子沒在帶是 null）}
        this.shown = 0;           // 畫出來的深度
        this.shownAt = null;
        this.seenAt = null;       // 最近一次看得到你
        this.you = null;          // 那時候你做到哪裡
        this.wait();
    }

    // 影子回到站直，等你在起點停好
    wait() {
        this.startAt = null;      // 影子這一輪從什麼時候開始（毫秒）；null 是在站直等
        this.phase = 'top';
        this.moved = false;       // 影子這一下，你有沒有跟著往下
        this.armed = false;       // 你在起點停好了
        this.rest = 0;            // 你停著的時候做到哪裡（手肘沒撐到最直的人不是 0）
        this.restRaw = null;      // 停著的時候的角度（或幾成高）
        this.still = [];          // 最近 ARM_MS 每一格 { t, fill, front }
    }

    // 影子在深度 depth 時，從最高到最低走了幾成（用角度或高度算，和你的一樣）：膝蓋彎到一半時，屁股還沒降到一半
    ghostPart(depth, front) {
        const key = front ? 'ratio' : 'angle', top = shapeAt(this.workoutId, 0, key);
        return (top - shapeAt(this.workoutId, depth, key)) / (top - shapeAt(this.workoutId, 1, key));
    }
    // 你剛開始往下，影子要從多深開始才會和你同時往下：看你從停著的樣子走了幾成，不看角度一不一樣
    //   站得很直（176°）的人彎到 143° 時已經下去三成半了，影子彎到 143° 只有三成
    begun(you) {
        const low = shapeAt(this.workoutId, 1, you.front ? 'ratio' : 'angle'), top = this.restRaw ?? shapeAt(this.workoutId, 0, you.front ? 'ratio' : 'angle');
        const part = top > low ? clamp((top - you.raw) / (top - low)) : 0;
        for (let i = 0; i < STEPS; i++) if (this.ghostPart(i / STEPS, you.front) >= part) return i / STEPS;
        return 1;
    }

    // 在起點停著嗎：人停下來了（still，settled.js）、最近 ARM_MS 都看得到、上下不超過 STILL_FILL、不是停在最低點
    settle(nowMs, you, still) {
        const w = this.still, last = w[w.length - 1];
        if (!you) {
            if (last && nowMs - last.t > GAP_MS) w.length = 0;
            return;
        }
        // 換了量法（走過來時背對手機、站好轉成側面）：重新算
        if (last && (last.front !== you.front || nowMs - last.t > GAP_MS)) w.length = 0;
        w.push({ t: nowMs, ...you });
        while (w.length > 1 && nowMs - w[1].t >= ARM_MS) w.shift();
        if (nowMs - w[0].t < ARM_MS) return;
        const fills = w.map(s => s.fill).sort((a, b) => a - b), low = fills[0], high = fills[fills.length - 1];
        if (!still || high - low > STILL_FILL || high > REST_FILL) return;
        this.rest = fills[fills.length >> 1];
        // 取比較直的那幾格：剛要往下時，膝蓋從 176° 彎到 150° 深度計都還是 0，中間值已經偏低了
        this.restRaw = w.map(s => s.raw).sort((a, b) => b - a)[Math.floor(w.length / 10)];
        this.armed = true;
    }

    // 每一格：nowMs 時間，you 你做到哪裡（doneSoFar 的結果，看不到是 null），still 人有沒有停下來（settled.js；走到定位的路上不算準備好）
    // 回傳 { depth（影子的深度）, phase, cue（這一格影子剛開始往下 'down'、剛開始往上 'up'，其他 null）, running（影子在帶）, front（你現在面對手機）, ready（你在起點）}
    update(nowMs, you, still = true) {
        if (!this.workoutId) return null;
        if (!this.timed) return { depth: 0, phase: 'hold', cue: null, running: false, front: false, ready: true };
        const seen = you && Number.isFinite(you.fill) && Number.isFinite(you.raw) ? { fill: clamp(you.fill), raw: you.raw, front: !!you.front } : null;
        if (seen) [this.seenAt, this.you] = [nowMs, seen];
        this.settle(nowMs, seen, still);
        let cue = null;
        if (seen) {
            this.samples.push({ t: nowMs, ...seen, startAt: null });
            while (nowMs - this.samples[0].t > KEEP_MS) this.samples.shift();
        }
        if (this.startAt === null) {
            if (!this.armed || !seen || seen.fill < this.rest + (seen.front ? START_FILL_FRONT : START_FILL)) return this.out(nowMs, 0, null);
            // 從你走到的地方一起開始
            this.startAt = nowMs - unease(Math.min(this.begun(seen), 0.99)) * this.tempo.down * 1000;
            this.phase = 'down';
            cue = 'down';
        } else if (nowMs - this.seenAt > LOST_MS) {
            this.wait();
            return this.out(nowMs, 0, null);
        }
        const g = ghostAt((nowMs - this.startAt) / 1000, this.tempo);
        if (g.phase !== this.phase) {
            // 影子做完一下、你都沒有跟著往下：在休息，停在站直等你
            if (g.phase === 'top' && !this.moved) {
                this.wait();
                return this.out(nowMs, 0, null);
            }
            if (g.phase === 'top') this.moved = false;
            if (g.phase === 'down' || g.phase === 'up') cue = g.phase;
            this.phase = g.phase;
        }
        if (seen) {
            if (seen.fill >= this.rest + MOVE_FILL * (1 - this.rest) && g.phase !== 'top') this.moved = true;
            this.samples[this.samples.length - 1].startAt = this.startAt;
        }
        return this.out(nowMs, g.depth, cue);
    }

    // front：畫正面的影子；ready：你在起點（站直、撐直），影子就照你現在的樣子對齊
    out(nowMs, depth, cue) {
        const step = this.shownAt === null ? 1 : Math.max(0, nowMs - this.shownAt) / 1000 * SLEW;
        this.shown += Math.min(step, Math.max(-step, depth - this.shown));
        this.shownAt = nowMs;
        const you = this.you;
        return { depth: this.shown, phase: this.phase, cue, running: this.startAt !== null, front: !!you && you.front, ready: !!you && you.fill <= this.rest + READY_FILL };
    }

    // 把影子前後挪 from～to 毫秒，找和這幾格最合的 → { lag, miss（平均差多少）}
    best(list, from, to) {
        let found = { lag: 0, miss: Infinity };
        for (let lag = from; lag <= to; lag += LAG_STEP) {
            let sum = 0;
            for (const s of list) sum += Math.abs(s.part - this.ghostPart(ghostAt((s.t - lag - s.startAt) / 1000, this.tempo).depth, s.front));
            const miss = sum / list.length;
            // 一樣好的挑離 0 最近的
            if (miss < found.miss - 1e-9 || (miss < found.miss + 1e-9 && Math.abs(lag) < Math.abs(found.lag))) found = { lag, miss };
        }
        return found;
    }

    // 一下做完：startMs、endMs 是這一下開始、結束的時間（毫秒，和 update 的時間同一個鐘）
    // 回傳 { score（0～100）, late（比影子慢幾秒，負的是快；速度差太多是 null）, pace（'fast'、'slow'、''）, shallow（不夠低）}；
    //   影子這段時間沒在帶、格子太少、時間不對回傳 null
    rate(startMs, endMs) {
        // 做完一下，下一下就能從這裡接著開始（連續做、中間沒停的人）
        if (this.timed && this.startAt === null) this.armed = true;
        if (!this.timed || !Number.isFinite(startMs) || !Number.isFinite(endMs) || !(endMs > startMs)) return null;
        // 這一下裡大多是側面還是面對手機量的，只用那一種（斜著拍時會一格一格換）
        const all = this.samples.filter(s => s.startAt !== null && s.t >= startMs && s.t <= endMs), front = all.filter(s => s.front).length * 2 > all.length;
        const inside = all.filter(s => s.front === front);
        if (inside.length < MIN_SAMPLES || inside[inside.length - 1].t - inside[0].t < COVER * (endMs - startMs)) return null;
        const wide = this.samples.filter(s => s.front === front && s.t >= startMs - BEFORE_MS && s.t <= endMs + AFTER_MS).map(s => s.raw);
        const top = Math.max(...wide), low = Math.min(...inside.map(s => s.raw));
        if (!(top > low)) return null;
        const list = inside.map(s => ({ ...s, part: (top - s.raw) / (top - low) }));
        const { miss } = this.best(list, EARLY_MS, LATE_MS), { lag } = this.best(list, FIND_EARLY, FIND_LATE), deep = Math.max(...inside.map(s => s.fill));
        const score = clamp(1 - Math.max(0, miss - NOISE) / FULL_MISS) * (DEPTH_BASE + (1 - DEPTH_BASE) * deep);
        // 低的那一半停多久，和影子比
        let lowS = 0;
        for (let i = 1; i < list.length; i++) if (list[i].part >= 0.5) lowS += (list[i].t - list[i - 1].t) / 1000;
        const { down, hold, up } = this.tempo, times = lowS / (down / 2 + hold + up / 2), pace = times < FAST_PACE ? 'fast' : times > SLOW_PACE ? 'slow' : '';
        return { score: Math.round(100 * score), late: pace ? null : lag / 1000, pace, shallow: deep < SHALLOW };
    }
}

// 提示的那一行：「跟練 92 分」，差得多的時候後面寫差在哪一件事（一次只說一件）
const PACE_WORDS = { fast: '做太快了', slow: '做太慢了' };
const secs = s => (Math.floor(Math.abs(s) * 10 + 1e-9) / 10).toFixed(1) + ' 秒';
export function rateText(rate) {
    if (!rate) return '';
    const why = rate.shallow ? '再低一點' : PACE_WORDS[rate.pace] ?? (rate.late >= SLOW_S ? '慢 ' + secs(rate.late) : rate.late <= -QUICK_S ? '快 ' + secs(rate.late) : '');
    return '跟練 ' + rate.score + ' 分' + (why ? ' · ' + why : '');
}

// 總結那一句：scores 是 [{ n（第幾下）, score, late（比影子慢幾秒）, pace }]；沒有分數回傳 ''（不顯示）
// 「影子跟練（標準節奏）：同步平均 86 分，最好第 2 下 95 分、最差第 5 下 71 分」；只有一下時不寫最好最差；
// 每一下都一樣時寫「每一下都是 99 分」（不寫「最好第 1 下 99 分、最差第 1 下 99 分」）；大多慢（快）得多時，最後寫差在哪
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
    const most = pace => list.filter(s => s.pace === pace).length * 2 > list.length;
    const lates = list.map(s => s.late).filter(Number.isFinite).sort((a, b) => a - b), late = lates.length * 2 > list.length ? lates[lates.length >> 1] : 0;
    if (most('fast') || most('slow')) line += '；大多做得比影子' + (most('fast') ? '快' : '慢') + '很多';
    else if (late >= SLOW_S) line += '；大多比影子慢 ' + secs(late);
    else if (late <= -QUICK_S) line += '；大多比影子快 ' + secs(late);
    return line;
}
