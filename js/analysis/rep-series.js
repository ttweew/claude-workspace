// 「每一下」圖表要畫的數字（10/27）：首頁的運動總結和重播分析用同一套，畫面上的數字才會一樣
// 這裡只算數字，畫圖在 js/ui/rep-chart.js
// 和總結（session.js 的 summarize）一致：角度四捨五入到整數、每下秒數到小數第 1 位、棒式的秒數無條件捨去
import { PUSHUP_CONFIG, LUNGE_CONFIG } from './workouts.js';
import { SQUAT_CONFIG } from './squat.js';
import { depthScale, depthValue, depthOf, repSeconds } from './reps.js';
import { errorName, PAUSE_REP } from './session.js';
import { errorRule, CAVE } from './form.js';
import { hasKnees } from './front-count.js';
import { repPhases, averagePhases, dropped } from './phases.js';
import { leadName } from './sides.js';

// 每個計次動作「到位」「再低一點」的門檻：和計次時判斷深度用的一樣（js/analysis/reps.js 的 depthScale）
//   thigh：看的是大腿離水平幾度（深蹲），不是關節的角度；of(rep)：這一下在這把尺上是多少
//   joint：圖表標題寫「最低的膝蓋角度」還是「手肘」
const lines = (config, joint) => ({ ...depthScale(config), thigh: !!config.level, of: rep => depthValue(rep, config), joint });
export const DEPTH_LINES = {
    squat: lines(SQUAT_CONFIG, '膝蓋'),
    pushup: lines(PUSHUP_CONFIG, '手肘'),
    lunge: lines(LUNGE_CONFIG, '膝蓋')
};
// 每一下多深畫成長條時多高（0～1；成績單、成績圖卡共用）：站直是 0；差 10° 才看得出高低
//   看角度的：150°（站直，計次的門檻）是 0、60° 是滿的（從 180° 量時每一條都差不多高）
//   深蹲看大腿：離水平 62°（深度計的圈開始填的地方）是 0、屁股比膝蓋低 25° 是滿的（真人蹲到底大多在 20～25°）
//   正面數的沒有角度，畫最矮的一小條
export const DEPTH_BAR = { angle: { low: 60, high: 150 }, thigh: { low: -25, high: SQUAT_CONFIG.level.top }, least: 0.06 };
export function depthHeight(workoutId, rep) {
    const d = DEPTH_LINES[workoutId], v = rep && !rep.front ? d.of(rep) : null;
    if (v === null) return DEPTH_BAR.least;
    const { low, high } = d.thigh ? DEPTH_BAR.thigh : DEPTH_BAR.angle;
    return Math.max(DEPTH_BAR.least, Math.min(1, (high - v) / (high - low)));
}
// 「到位」那條線畫在多高
export const goodHeight = workoutId => depthHeight(workoutId, { min: DEPTH_LINES[workoutId].good, level: DEPTH_LINES[workoutId].good });
// 面對手機做的深蹲（12/24）：沒有深度，長條畫膝蓋打開多少（rep.knees：兩膝的距離是兩腳的幾 %）
//   公開資料的真人（Mendeley 正對手機、標「做對」的 568 下）九成在 104～179%，中間值 130～140%；75% 以下是內夾（form.js 的 CAVE）
export const KNEE_BAR = { low: 50, high: 170, line: 100 - CAVE * 100 };
export const kneesHeight = rep => (hasKnees(rep) ? Math.max(DEPTH_BAR.least, Math.min(1, (rep.knees - KNEE_BAR.low) / (KNEE_BAR.high - KNEE_BAR.low))) : DEPTH_BAR.least);
// 這一組的長條畫什麼：有側面做的畫深度；全部面對手機、看了膝蓋的畫膝蓋；都沒有是 null
export const barKind = items => (items.some(r => r && !r.front && isNum(r.min)) ? 'depth' : items.some(hasKnees) ? 'knees' : null);
const DEPTHS = ['good', 'close', 'shallow'];
const isNum = v => typeof v === 'number' && Number.isFinite(v);
// 動作穩定度（stability.js）的數字：在範圍裡才用（被改壞的是 null）；重心前後晃動是 %（小腿長 100%），棒式是度
const within = (v, lo, hi) => (isNum(v) && v >= lo && v <= hi ? v : null);

// 錯誤：只留這個動作認得的（重播分析讀的是檔案，可能被改過；constructor 這種名字不能拿去查）
export function errorNames(workoutId, list) {
    return Array.isArray(list) ? list.filter(id => typeof id === 'string' && errorRule(workoutId, id)).map(errorName) : [];
}

// workoutId：動作代號；items：計次的動作是每一下 { min, depth, start, end, errors }（秒），棒式是每一次 { seconds, errors }
// 回傳 null（不是計次或棒式、沒有可以畫的）或
//   計次：{ kind: 'reps', joint, thigh, good, close, reps: [{ n, angle, level, depth, seconds, errors, similarity }], tempo }
//   level：深蹲才有，大腿最低時離水平幾度（整數；沒有、或被改壞的是 null）。深蹲的 good、close 是這個的門檻，不是 angle 的
//   phases（12/24，phases.js）：下去、停、上來各幾秒 { down, hold, up }，加起來是 seconds；看不出來的是 null。整組平均的在 series.phases；fast：下去太快、像掉下去
//   lead、drop（12/24，sides.js）：弓箭步哪隻腳在前（'左腳'、'右腳'）、屁股往下腿長的幾 %；看不出來是 null
//   similarity：和示範動作相似幾分（0～100 的整數；沒有算、或被改壞的是 null），疲勞分析（fatigue.js）用
//   start、end：這一下開始、結束是第幾秒（壞掉的是 null），疲勞分析找中途休息用
//   stalls：中途卡住幾次（fluency.js；這個動作不看、或被改壞的是 null），動作流暢度用
//   sway：重心前後晃動（%，stability.js；這個動作不看、格數不夠、或被改壞的是 null），動作穩定度用
//   棒式：{ kind: 'hold', holds: [{ n, seconds, errors, sway, swayFront, swayBack, levelFront, levelBack, front（面對手機、只計時才有） }] }（髖部晃動、位置，度，見 stability.js）
// n 是第幾下（照原本的順序；數字壞掉的那一下不畫，但後面的編號不變，和重播分析的表格對得起來）
// tempo：平均每下幾秒，和總結的「每下約 2.3 秒」同一個算法（先平均再四捨五入；中途停住超過 10 秒的不算，見 session.js 的 PAUSE_REP）
export function repSeries(workoutId, items) {
    if (!Array.isArray(items) || !items.length) return null;
    if (workoutId === 'plank') {
        const holds = [];
        items.forEach((h, i) => {
            if (h && isNum(h.seconds) && h.seconds >= 0) {
                holds.push({ n: i + 1, seconds: Math.floor(h.seconds), errors: errorNames(workoutId, h.errors),
                    sway: within(h.sway, 0, 90), swayFront: within(h.swayFront, 0, 90), swayBack: within(h.swayBack, 0, 90),
                    levelFront: within(h.levelFront, -90, 90), levelBack: within(h.levelBack, -90, 90),
                    ...(h.front === true ? { front: true } : {}) });
            }
        });
        return holds.length ? { kind: 'hold', holds } : null;
    }
    const lines = Object.prototype.hasOwnProperty.call(DEPTH_LINES, workoutId) ? DEPTH_LINES[workoutId] : null;
    if (!lines) return null;
    const reps = [], raw = [], kept = [];
    items.forEach((r, i) => {
        if (!r || !isNum(r.min) || r.min < 0 || r.min > 180) return;
        const angle = Math.round(r.min), value = lines.of(r);
        const level = lines.thigh && value !== null && Math.abs(value) <= 90 ? Math.round(value) : null;
        const depth = DEPTHS.includes(r.depth) ? r.depth : value !== null ? depthOf(value, lines) : 'close';
        const ok = isNum(r.start) && isNum(r.end) && r.end >= r.start;
        const seconds = ok ? Math.round(repSeconds(r) * 10) / 10 : null;
        if (ok) raw.push(repSeconds(r));
        if (ok && seconds <= PAUSE_REP) kept.push(r);
        const similarity = isNum(r.similarity) && r.similarity >= 0 && r.similarity <= 100 ? Math.round(r.similarity) : null;
        reps.push({ n: i + 1, angle, ...(lines.thigh ? { level } : {}), depth, seconds, phases: ok ? repPhases(r, seconds) : null, fast: dropped(workoutId, r), ...(workoutId === 'lunge' ? { lead: leadName(r), drop: within(r.drop, 1, 200) } : {}), errors: errorNames(workoutId, r.errors), similarity,
            start: ok ? r.start : null, end: ok ? r.end : null,
            stalls: Number.isInteger(r.stalls) && r.stalls >= 0 && r.stalls <= 99 ? r.stalls : null,
            sway: within(r.sway, 0, 100) });
    });
    if (!reps.length) return null;
    const normal = raw.filter(d => Math.round(d * 10) / 10 <= PAUSE_REP);
    const use = normal.length ? normal : raw;
    const tempo = use.length ? Math.round(use.reduce((a, b) => a + b, 0) / use.length * 10) / 10 : null;
    return { kind: 'reps', joint: lines.joint, thigh: lines.thigh, good: lines.good, close: lines.close, reps, tempo, phases: tempo === null ? null : averagePhases(kept, tempo) };
}
