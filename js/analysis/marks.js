// 每一下做得怎樣，用一個字母記（12/22 成績單的圓環；12/24 從 score-card.js 搬出來，測驗、報表也用）
import { WORKOUTS } from './workouts.js';
import { KNEES_OK_TEXT, hasKnees } from './front-count.js';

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
