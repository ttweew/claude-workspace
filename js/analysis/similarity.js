// 動作相似度：每一下的角度曲線（例如深蹲的膝蓋角度從站直 → 蹲下 → 站直）和標準動作的曲線比對，給 0～100 分
//
// 用「動態時間校正」（DTW，Dynamic Time Warping）：兩條曲線快慢不同也能對齊，
//   例如標準動作 2.4 秒一下、使用者 4 秒一下，DTW 會把「蹲到最低」對到「蹲到最低」再比角度差，不會因為比較慢就扣分
// 分數：對齊後平均每一點差幾度，差 0° 是 100 分，每差 1° 扣 2.5 分（平均差 4° 約 90 分、12° 約 70 分、40° 以上 0 分）
// 對齊時最多偏移一下的 20%（Sakoe-Chiba 限制）：底部停久一點、上下快慢不同都對得起來，但蹲得淺不能靠「拉長對齊」混過去
//   實測（合成曲線，12/22 起）：標準深蹲約 99 分、底部停 2 秒約 97 分、最低 100° 約 86 分、110° 約 77 分、125° 約 59 分
// 標準曲線取自示範動畫（js/ui/demo.js）的標準姿勢，和使用者看到的示範一樣；深蹲只到膝蓋 85°（見 SQUAT_LOW）
// 只比同一段（12/22）：每一下的曲線從「站直／伸直的門檻」開始、回到門檻就結束（reps.js），標準曲線也剪成一樣的頭尾再比
//   門檻放寬後（深蹲 150°、伏地挺身 140°），沒剪的話標準曲線多出頭尾 168°→150° 那一段，同一下平白少 3～4 分；
//   剪了以後真人的同一下和以前差不多（中位數 +1 分），做到位的高一點、太淺的低一點，分得更開
// 這是可以講得出原理的「智慧分析」：不用訓練資料，結果可以解釋（哪裡差、差幾度）

import { POSES, angleAt } from '../ui/demo.js';

export const SIMILARITY = { points: 40, perDegree: 2.5, window: 0.2 };

// 曲線重新取樣成 n 點（依時間平均分配）；samples：[{ t, v }]
export function resample(samples, n = SIMILARITY.points) {
    if (samples.length < 2) return samples.map(s => s.v);
    const t0 = samples[0].t, t1 = samples[samples.length - 1].t;
    const out = [];
    let j = 0;
    for (let i = 0; i < n; i++) {
        const t = t0 + (t1 - t0) * i / (n - 1);
        while (j < samples.length - 2 && samples[j + 1].t < t) j++;
        const a = samples[j], b = samples[j + 1];
        const f = b.t === a.t ? 0 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
        out.push(a.v + (b.v - a.v) * f);
    }
    return out;
}

// DTW：兩條曲線對齊後，平均每一點差幾度（路徑上的差距總和 ÷ 路徑長度）
// window：對齊時最多偏移幾點（限制太離譜的對齊，也比較快）
export function dtw(a, b, window = Math.ceil(Math.max(a.length, b.length) * SIMILARITY.window)) {
    const n = a.length, m = b.length;
    if (!n || !m) return null;
    const w = Math.max(window, Math.abs(n - m));
    const INF = Infinity;
    // cost[i][j]：對齊到 a[i]、b[j] 為止的最小總差距；len[i][j]：那條路徑的長度
    let prevCost = new Float64Array(m + 1).fill(INF), prevLen = new Float64Array(m + 1);
    prevCost[0] = 0;
    for (let i = 1; i <= n; i++) {
        const cost = new Float64Array(m + 1).fill(INF), len = new Float64Array(m + 1);
        const lo = Math.max(1, i - w), hi = Math.min(m, i + w);
        for (let j = lo; j <= hi; j++) {
            const d = Math.abs(a[i - 1] - b[j - 1]);
            // 三個方向取總差距最小的（同樣小時取路徑短的）
            let best = prevCost[j - 1], bl = prevLen[j - 1];
            if (prevCost[j] < best) { best = prevCost[j]; bl = prevLen[j]; }
            if (cost[j - 1] < best) { best = cost[j - 1]; bl = len[j - 1]; }
            cost[j] = best + d;
            len[j] = bl + 1;
        }
        prevCost = cost;
        prevLen = len;
    }
    return prevCost[m] / prevLen[m];
}

export function score(meanDiff) {
    if (meanDiff === null || !Number.isFinite(meanDiff)) return null;
    return Math.max(0, Math.min(100, Math.round(100 - meanDiff * SIMILARITY.perDegree)));
}

// ---------- 標準曲線（示範動畫的一下：往下 → 停一下 → 往上） ----------
const ease = t => t * t * (3 - 2 * t);
// 整條標準曲線（還沒取樣）；per：每 0.1 秒幾點（要剪頭尾的用 10：剪的地方差不到 1°；弓箭步照以前用 1，分數一點都不變）
function standardCurve(angleOf, per) {
    const out = [];
    const DOWN = 13 * per, HOLD = 4 * per, UP = 13 * per;   // 和示範動畫的節奏相同（往下 1.3 秒、停 0.4 秒、往上 1.3 秒）
    for (let i = 0; i <= DOWN; i++) out.push(angleOf(ease(i / DOWN)));
    for (let i = 0; i < HOLD; i++) out.push(angleOf(1));
    for (let i = UP; i >= 0; i--) out.push(angleOf(ease(i / UP)));
    return out;
}
// 深蹲：膝蓋從 168° 到 85°。12/24 起示範動畫蹲到大腿平行（膝蓋 60°），相似度照舊只比形狀（快慢、順不順）：
//   夠不夠深另外看大腿（squat.js），成績單、AI 評分都有算；標準曲線也跟著改深的話，沒蹲到平行的人同一件事會被扣兩次
//   比 85° 深的照樣拉到一樣深再比（deeper）
const SQUAT_TOP = 168, SQUAT_LOW = 85;
const CURVES = {
    squat: standardCurve(d => SQUAT_TOP + (SQUAT_LOW - SQUAT_TOP) * d, 10),
    pushup: standardCurve(d => { const [sh, el, hand] = POSES.pushup(d).lines[1]; return angleAt(sh, el, hand); }, 10),
    lunge: standardCurve(d => {
        const p = POSES.lunge(d);
        const [, hip, kF, f] = p.lines[0], [h2, kB, b] = p.lines[1];
        return Math.max(angleAt(hip, kF, f), angleAt(h2, kB, b));
    }, 1)
};

// 剪頭尾的動作：12/22 改了門檻的這兩個。弓箭步的門檻沒改，分數照以前的算法
//   試過弓箭步也剪：火柴人的分數變成接近 100，只用火柴人訓練的弓箭步 AI 就學成「分數沒那麼高就是做錯」，
//   MM-Fit 真人的弓箭步 208 下，說做對的從 181 下變成 8 下。有真人的弓箭步可以訓練時再一起改
const CLIPPED = ['squat', 'pushup'];

// 做得比示範深（12/23）：把標準曲線往下拉到一樣深，只比形狀（快慢、順不順），深不扣分；比示範淺的不動，照樣扣分
//   量過才知道（docs/score.md）：示範的深蹲最低 85°，公開資料裡做對的深蹲蹲到 45° 只有 70～80 分，比 80° 的 96 分低，
//   伏地挺身手肘彎到 50° 的 77 分也比沒到位的 100°（87 分）低：蹲得越深、分數越低，方向反了
function deeper(curve, deepest) {
    const low = Math.min(...curve), top = Math.max(...curve);
    if (!(deepest < low) || !(deepest > 0)) return curve;
    const k = (top - deepest) / (top - low);
    return curve.map(v => top - (top - v) * k);
}

// 標準曲線剪頭尾：開頭從 from 度以下開始、結尾到 to 度為止，再取樣成 40 點
//   剪掉的只有比「使用者這一下的頭尾」還直的部分；使用者的頭尾一定在門檻以上（reps.js），所以蹲得淺、沒伸直不會因為剪了而加分
export function templateFor(workoutId, from = Infinity, to = Infinity, deepest = Infinity) {
    let curve = Object.prototype.hasOwnProperty.call(CURVES, workoutId) ? CURVES[workoutId] : null;
    if (!curve) return null;
    if (CLIPPED.includes(workoutId)) curve = deeper(curve, deepest);
    const bottom = curve.indexOf(Math.min(...curve));
    let a = 0, b = curve.length - 1;
    if (CLIPPED.includes(workoutId)) {
        while (a < bottom && curve[a] > from) a++;
        while (b > bottom && curve[b] > to) b--;
    }
    return resample(curve.slice(a, b + 1).map((v, i) => ({ t: i, v })));
}
export const TEMPLATES = Object.fromEntries(Object.keys(CURVES).map(id => [id, templateFor(id)]));

// 這一下最深的角度：最低的那幾格的中間值，單獨一格跳到很低不算（不然標準曲線會跟著雜訊拉下去）
function lowest(samples) {
    const v = samples.map(s => s.v).sort((a, b) => a - b);
    return v[Math.min(v.length - 1, 1)];
}

// 一下的相似度（0～100），沒有標準曲線（例如棒式）或點太少時回傳 null
export function repSimilarity(workoutId, samples) {
    if (!samples || samples.length < 5) return null;
    const template = templateFor(workoutId, samples[0].v, samples[samples.length - 1].v, lowest(samples));
    return template ? score(dtw(resample(samples), template)) : null;
}
