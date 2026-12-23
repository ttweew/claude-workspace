// 語音對話教練（12/1，js/analysis/voice-intent.js 聽懂之後）回答的話：問幾下了、撐多久、做得怎樣
// 只有算字（node 測試：tests/voice-intent.test.mjs）；什麼時候講、做什麼在 js/pages/main.js
// 數字和畫面上一樣：次數就是大字儀表板的數字；秒數一律無條件捨去（和儀表板、總結一樣）

import { FRONT_HOLD_TEXT, FRONT_REP_TEXT, KNEES_OK_TEXT, hasKnees } from './front-count.js';

// workout：js/analysis/workouts.js 的動作 { id, name, kind（'reps' 或 'hold'）}
// count：最近一格 tracker 的 count（{ reps } 或 { seconds }），還沒有是 null；goal：這次的目標（下數或秒數），沒有是 null
export function countReply(workout, count, goal = null) {
    if (!workout || workout.id === 'free') return '現在是自由模式，不數次數；可以說換深蹲';
    if (workout.kind === 'hold') {
        const s = Math.floor(count && Number.isFinite(count.seconds) ? count.seconds : 0);
        let line = workout.name + '撐了 ' + s + ' 秒';
        if (Number.isFinite(goal) && goal > 0) line += s >= goal ? '，目標 ' + goal + ' 秒達成了' : '，還差 ' + (goal - s) + ' 秒';
        return line;
    }
    const n = count && Number.isInteger(count.reps) ? count.reps : 0;
    let line = workout.name + ' ' + n + ' 下';
    if (Number.isInteger(goal) && goal > 0) line += n >= goal ? '，目標 ' + goal + ' 下達成了' : '，還差 ' + (goal - n) + ' 下';
    return line;
}

// 做得怎樣：這次做完的每一下（tracker.items）—— 幾下、到位幾下、最常出現的錯誤
// names(id)：錯誤的短名稱（form.js 的 errorShort）
const DEPTH_GOOD = 'good';
export function reportReply(workout, items, names) {
    if (!workout || workout.id === 'free') return '現在是自由模式，沒有評分；選了動作才會數、會評分';
    const list = Array.isArray(items) ? items.filter(Boolean) : [];
    if (!list.length) return '還沒有做完一下，做完再問我';
    const hold = workout.kind === 'hold';
    const head = hold ? workout.name + '撐了 ' + list.length + ' 次' : workout.name + ' ' + list.length + ' 下';
    // 只數次數（棒式是只計時）的那幾下：到位、有沒有做錯只看有判斷姿勢的，另外說幾下
    const front = list.filter(r => r.front === true).length;
    const judged = list.length - front;
    const good = hold || !judged ? null : list.filter(r => r.depth === DEPTH_GOOD).length;
    // 最常出現的錯誤（一樣多時先出現的那一種）
    const tally = new Map();
    for (const r of list) for (const id of Array.isArray(r.errors) ? r.errors : []) tally.set(id, (tally.get(id) || 0) + 1);
    let worst = null;
    for (const [id, n] of tally) if (!worst || n > worst.n) worst = { id, n };
    const parts = [head];
    if (good !== null) parts.push(good === judged ? (front ? '看得到姿勢的每一下都到位' : '每一下都到位') : '到位 ' + good + ' 下');
    // 正對手機看了膝蓋的（12/24）：不說「只數次數」；都沒有內夾就說出來
    const knees = list.some(hasKnees), only = hold ? FRONT_HOLD_TEXT : knees ? '面對手機' : FRONT_REP_TEXT;
    if (front && (judged || !knees)) parts.push(judged ? front + (hold ? ' 次' : ' 下') + only : only);
    parts.push(worst ? '最常出現的是' + names(worst.id) + ' ' + worst.n + (hold ? ' 次' : ' 下') : judged ? '沒有動作錯誤' : knees ? KNEES_OK_TEXT + '，側身才看得到蹲多深' : '側身才看得到姿勢');
    return parts.join('，');
}
