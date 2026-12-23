// 成績單（第二輪打磨 1，12/22）：做完一組，第一眼要看到的幾樣東西
//   做了幾下（棒式：最久撐多久）、一格一下的圓環、AI 評分、和上次比、下次先改哪一件事（js/analysis/coach.js 的 topFix）
// 這裡只算要寫什麼，畫面在 js/ui/score-card.js。數字都從總結（session.js）和每一下（counter.reps、counter.holds）來，和下面的詳細分析一樣
import { WORKOUTS, isWorkout, formatSeconds } from './workouts.js';
import { judgedCount, frontCount, kneesCount } from './session.js';
import { validGoal } from './goal.js';
import { FRONT_HOLD_TEXT, KNEES_OK_TEXT, hasKnees } from './front-count.js';
import { changed } from './progress.js';
import { setNumber, lastWord } from './set-number.js';
import { amountOf } from './sets.js';
import { followUp } from './follow-up.js';

// 每一下在圓環上的一格：一個字母（存進運動紀錄用，以前的紀錄也畫得出圓環）
//   g 做對、c 再改一點（有錯誤，或再低一點就到位）、s 太淺、f 只數次數（看不到姿勢）；棒式一次一格：g 做對、c 有錯誤、f 只計時
//   k 正對手機、膝蓋沒有內夾（12/24）：和 f 一樣是藍色，因為還不知道蹲多深，不能算「做對」；內夾的是 c
// 顏色照畫面上每一下的提示（main.js 的 finishRep）：到位但有錯誤的也算「再改一點」
export const MARKS = {
    g: { name: '做對', cls: 'good' },
    c: { name: '再改一點', cls: 'close' },
    s: { name: '太淺', cls: 'shallow' },
    k: { name: KNEES_OK_TEXT, cls: 'front' },
    f: { name: '只數次數', cls: 'front' }
};
export function markOf(workoutId, item) {
    const wrong = Array.isArray(item.errors) && item.errors.length > 0;
    if (item.front) return !hasKnees(item) ? 'f' : wrong ? 'c' : 'k';
    if (WORKOUTS[workoutId].kind === 'hold') return wrong ? 'c' : 'g';
    if (item.depth === 'shallow') return 's';
    return item.depth === 'good' && !wrong ? 'g' : 'c';
}
export const marksOf = (workoutId, items) => items.map(it => markOf(workoutId, it)).join('');

// 存在運動紀錄裡的（只在這台裝置，不上傳雲端：js/cloud/sync.js 的白名單沒有）：可能是舊的（沒有）、或被改過，對不起來就當作沒有
export function savedMarks(s) {
    return typeof s.marks === 'string' && s.marks.length === s.count && /^[gcsfk]+$/.test(s.marks) ? s.marks : null;
}
export const savedScore = s => (Number.isInteger(s.score) && s.score >= 0 && s.score <= 100 ? s.score : null);

// 大數字：計次是幾下，棒式是最久的一次撐多久（無條件捨去，和畫面上的秒數一樣）
export const amount = amountOf;
export function bigText(s) {
    return WORKOUTS[s.workout].kind === 'hold' ? { value: formatSeconds(s.best), unit: '' } : { value: String(s.count), unit: '下' };
}

// 目標：做到了沒；沒設目標（或被改過）是 null
export function goalState(s) {
    if (!validGoal(s.workout, s.goal)) return null;
    const left = s.goal - amount(s);
    return left <= 0 ? { done: true, text: '做到目標' } : { done: false, text: '離目標還有 ' + left + (WORKOUTS[s.workout].kind === 'hold' ? ' 秒' : ' 下') };
}

// 圓環要畫的格子（每一格一個字母，null 是還沒做到的空格）：
//   計次：一下一格；設了目標還沒做到時，目標幾下就幾格，還沒做的是空的（7／10 下看得出差三格）
//   棒式：設了目標時整圈是目標、亮的是撐到的比例（回傳 { fill }）；沒設目標一次一格
//   以前的紀錄沒有每一下（marks 是 null）：一整圈灰的
export function ringPlan(s, marks) {
    const goal = validGoal(s.workout, s.goal) ? s.goal : null;
    if (WORKOUTS[s.workout].kind === 'hold') {
        if (goal !== null) return { fill: Math.min(1, amount(s) / goal), mark: !marks || marks.includes('g') ? 'g' : /^f+$/.test(marks) ? 'f' : 'c' };
        return { cells: marks ? [...marks] : [null] };
    }
    if (!marks) return { cells: [null] };
    return { cells: [...marks, ...Array(goal !== null && goal > marks.length ? goal - marks.length : 0).fill(null)] };
}

// 圓環下面的三格數字；算不出來的那一格不放（例如全部是正面數的，沒有分數、沒有到位）
// sway：身體晃動的短字（shortStability）：棒式只撐一次時，「總共」「幾次」和大數字一樣，換成晃動
export function tiles(s, score, sway = null) {
    const out = [];
    if (score !== null) out.push({ value: String(score), label: 'AI 評分' });
    if (WORKOUTS[s.workout].kind === 'hold') {
        if (s.count > 1) out.push({ value: formatSeconds(s.total), label: '總共撐了' }, { value: s.count + ' 次', label: '撐了幾次' });
        else if (sway) out.push({ value: sway, label: '身體晃動' });
        return out;
    }
    const judged = judgedCount(s);
    if (judged) out.push({ value: s.good + '／' + judged, label: s.workout === 'squat' ? '蹲到位' : '到位' });
    // 全部都只數次數：和大數字、圖例一樣，不再寫一次
    if (frontCount(s) && judged) out.push({ value: frontCount(s) + ' 下', label: kneesCount(s) ? '面對手機' : '只數次數' });
    out.push({ value: s.tempo + ' 秒', label: '每一下' });
    return out.slice(0, 3);
}

// 目前最多的一次是幾下（棒式最久幾秒）：要有兩次以上的紀錄才算數，只比過一次時「比上次多」就夠了；沒有是 null
//   運動中破紀錄當場說（js/analysis/record.js）和成績單用同一個
export function bestBefore(workoutId, earlier) {
    const same = (Array.isArray(earlier) ? earlier : []).filter(x => x && x.workout === workoutId);
    return same.length > 1 ? Math.max(...same.map(amount)) : null;
}
// 今天連著做的第幾組：「第 2 組」；第一組不寫
export function setText(s, earlier) {
    const n = setNumber(s, earlier);
    return n > 1 ? '第 ' + n + ' 組' : '';
}
// 和以前比的一句話。earlier：這一次以前的全部紀錄（舊的在前面）；幾分鐘前剛做完的叫「上一組」（set-number.js）
//   record：是不是目前最好的一次
//   上次要改的這次改好了（12/24，follow-up.js）：接在後面；做得比較少但是改好了，用「但是」：動作做好比多做幾下要緊
export function news(s, earlier) {
    const n = compared(s, earlier), better = n.trend === 'first' ? '' : followUp(s, earlier);
    return better ? { ...n, text: n.text + (n.trend === 'down' ? '，但是' : '，') + better } : n;
}
function compared(s, earlier) {
    const w = WORKOUTS[s.workout], hold = w.kind === 'hold', unit = hold ? ' 秒' : ' 下';
    const same = earlier.filter(x => x.workout === s.workout);
    if (!same.length) return { trend: 'first', record: false, text: '第一次做' + w.name + '，下次就有得比了' };
    const last = same[same.length - 1], d = amount(s) - amount(last), word = lastWord(s, last), best = bestBefore(s.workout, earlier);
    const record = best !== null && amount(s) > best;
    if (d > 0) return { trend: 'up', record, text: '比' + word + (hold ? '多撐 ' : '多 ') + d + unit + (record ? '，是目前最' + (hold ? '久' : '多') + '的一次' : '') };
    if (d < 0) return { trend: 'down', record: false, text: '比' + word + (hold ? '少撐 ' : '少 ') + -d + unit };
    // 一樣多的時候看分數：進步了要說出來。差不到 20 分可能只是誤差，不說（12/24，progress.js；以前多 3 分也寫進步）
    const [now, was] = [savedScore(s), savedScore(last)], up = now !== null && was !== null && changed('score', was, now) ? now - was : 0;
    return { trend: up > 0 ? 'up' : 'same', record: false, text: '和' + word + (hold ? '撐一樣久' : '一樣 ' + s.count + ' 下') + (up > 0 ? '，分數多 ' + up + ' 分' : '') };
}

// 什麼時候做的：今天、昨天說人話，再久的寫日期；做了多久
const DAY = ['日', '一', '二', '三', '四', '五', '六'];
export function whenText(ms, now = Date.now()) {
    const d = new Date(ms), n = new Date(now);
    const midnight = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((midnight(n) - midnight(d)) / 86400000);
    const clock = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (days === 0) return '今天 ' + clock;
    if (days === 1) return '昨天 ' + clock;
    return (d.getFullYear() === n.getFullYear() ? '' : d.getFullYear() + ' 年 ') + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日（' + DAY[d.getDay()] + '）' + clock;
}
export function lastedText(minutes) {
    if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) return '';
    const sec = Math.floor(minutes * 60);
    if (sec < 1) return '';
    if (sec < 60) return '做了 ' + sec + ' 秒';
    return '做了 ' + Math.floor(sec / 60) + ' 分' + (sec % 60 ? ' ' + (sec % 60) + ' 秒' : '鐘');
}

// 圓環的一格一格：n 格，從正上方順時針；回傳每一格的 SVG 路徑
// 格子中間留空隙；太多下（40 下以上）時空隙縮小，一格至少看得到
export function ringPaths(n, { cx, cy, r }) {
    if (!(n > 0)) return [];
    const at = deg => {
        const a = (deg - 90) * Math.PI / 180;
        return (cx + r * Math.cos(a)).toFixed(2) + ' ' + (cy + r * Math.sin(a)).toFixed(2);
    };
    // 只有一格是一整圈：起點和終點同一個位置時 SVG 什麼都不畫，拆成兩個半圓
    if (n === 1) return ['M' + at(0) + 'A' + r + ' ' + r + ' 0 0 1 ' + at(180) + 'A' + r + ' ' + r + ' 0 0 1 ' + at(360)];
    const step = 360 / n, gap = Math.min(3.2, step * 0.3);
    return Array.from({ length: n }, (_, i) => {
        const from = i * step + gap / 2, to = (i + 1) * step - gap / 2;
        return 'M' + at(from) + 'A' + r + ' ' + r + ' 0 ' + (to - from > 180 ? 1 : 0) + ' 1 ' + at(to);
    });
}

// 圖例：圓環上有的顏色各幾下（顏色一定配字和數字）
export function legend(marks, unit) {
    return Object.keys(MARKS).map(k => ({ ...MARKS[k], key: k, n: [...marks].filter(m => m === k).length })).filter(x => x.n).map(x => ({ cls: x.cls, text: (x.key === 'f' && unit === '次' ? FRONT_HOLD_TEXT : x.name) + ' ' + x.n + ' ' + unit }));
}

// 首頁「上次的成績」那一行：「深蹲 10 下，85 分」
export function shortScore(s) {
    if (!s || !isWorkout(s.workout)) return '';
    const big = bigText(s), score = savedScore(s);
    return WORKOUTS[s.workout].name + ' ' + big.value + (big.unit ? ' ' + big.unit : '') + (score === null ? '' : '，' + score + ' 分');
}

// 詳細分析每一列右邊短短的結果（點開才看完整的一句）；沒有東西可以說的回傳 null，那一列不出現
//   （以前「做 6 下以上才比前段和後段（這次 3 下）」這種也占一段：沒有結果的先不寫）
// f：fatigue.js 的 fatigueOf
export function shortFatigue(f) {
    if (!f || !f.enough) return null;
    return f.signs.length ? f.signs[0].text.replace(/（.*$/, '') : '沒有變差';
}
// f：fluency.js 的 fluencyOf
export function shortFluency(f) {
    if (!f) return null;
    const stuck = f.stalls ? f.stalls.list.length : 0;
    if (stuck) return stuck + ' 下卡住';
    if (f.rhythm) return f.rhythm.steady ? '穩' : '忽快忽慢';
    return f.stalls ? '沒有卡住' : null;
}
// st：stability.js 的 stabilityOf
export function shortStability(st) {
    if (!st) return null;
    const v = st.kind === 'hold' ? st.sway : st.average;
    return Number.isFinite(v) ? (st.kind === 'hold' ? '±' + v + '°' : v + '%') : null;
}
// judged：ai-judge.js 的 judgeReps；unit：下、次
export function shortAi(judged, unit) {
    const done = (judged || []).filter(j => j && j.ai);
    if (!done.length) return null;
    const same = done.filter(j => j.ai.label === j.rule).length;
    return same === done.length ? '和規則都一樣' : done.length + ' ' + unit + '有 ' + (done.length - same) + ' ' + unit + '不一樣';
}
