// 每週的目標（12/24，docs/benchmark.md 第 12 項）：最近 7 天想運動幾天
//   為什麼從 2 天開始：肌力要進步，每週至少練 2 次（ACSM 2026，docs/standards.md）
//   看最近 7 天，不看「連續幾天」、也不從星期一重算：斷一天就歸零，反而不想再來；今天做了，馬上多一天
export const WEEK_GOALS = [2, 3, 4, 5];
export const WEEK_DEFAULT = 2;
const KEY = 'weekGoal';

export function loadWeekGoal() {
    try {
        const v = JSON.parse(localStorage.getItem(KEY) || 'null');
        return WEEK_GOALS.includes(v) ? v : WEEK_DEFAULT;
    } catch (err) {
        return WEEK_DEFAULT;    // 壞掉、不能讀就用預設
    }
}
export function saveWeekGoal(value) {
    const goal = WEEK_GOALS.includes(value) ? value : WEEK_DEFAULT;
    try { localStorage.setItem(KEY, JSON.stringify(goal)); } catch (err) { /* 不能存（無痕模式）就這次有效 */ }
    return goal;
}

const key = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const dated = history => (Array.isArray(history) ? history : []).filter(s => s && Number.isFinite(s.date));
// 最近 7 天（今天在最後）哪幾天有運動：首頁「上次的成績」旁邊的七個小圓點。照裝置的日期算，一天做好幾次算一天
export function activeDays(history, now = Date.now(), n = 7) {
    const done = new Set(dated(history).map(s => key(new Date(s.date))));
    const today = new Date(now);
    return Array.from({ length: n }, (_, i) => done.has(key(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (n - 1 - i)))));
}

// { days（七天哪幾天）, n（幾天）, goal, done（做到了沒）, short（「1／2 天」、做到了「3 天」）, text（螢幕閱讀器念的） }
export function weekOf(history, goal, now = Date.now()) {
    const days = activeDays(history, now), n = days.filter(Boolean).length, done = n >= goal;
    return { days, n, goal, done, short: done ? n + ' 天' : n + '／' + goal + ' 天', text: '最近 7 天運動 ' + n + ' 天，' + (done ? '做到每週 ' + goal + ' 天的目標' : '目標 ' + goal + ' 天') };
}

// 剛做完的這一次讓目標剛好做到（history 已經有這一次）：回傳成績單上要說的那一句，不是就回傳 ''
//   run：這次開鏡頭存了幾筆（智慧課表一次好幾筆）。今天已經做過的不再說；本來就超過目標的也不說
export function weekNews(history, goal, run = 1, now = Date.now()) {
    const w = weekOf(history, goal, now), today = key(new Date(now));
    return w.n === goal && dated(history).filter(s => key(new Date(s.date)) === today).length <= run ? '最近 7 天運動 ' + w.n + ' 天，做到每週的目標' : '';
}
