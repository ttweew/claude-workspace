// 做完一組之後：還能再做幾下、下一組做幾下、休息多久、下次做幾下（12/24，docs/benchmark.md 第 9、10 項）
//   Tempo、Freeletics 做完都問「還能再做幾下」，拿來排下一組：同樣 10 下，還很輕鬆的可以多做，快做到底的要多休息；光看次數和對錯看不出來
//   只問一個範圍就夠：練過、沒練過的人猜「還能再做幾下」，平均都只少猜 1 下（Halperin 等人，2022；docs/standards.md）
//   留 2～3 下的力氣就夠有效，不用每次做到沒力（ACSM 2026，docs/standards.md）
// 「下次做幾下」只有這裡算：智慧課表（plan.js）、成績單和教練建議（coach.js）寫的是同一個數字。
//   12/24 以前成績單寫「多做 2 下」、課表排「多 1 下」，兩邊不一樣
// 捷徑：多兩成、少兩成、休息 1～2 分鐘是我們自己訂的整數，沒有研究直接這樣做；那些研究多半是舉重，不是徒手動作。
//   組員實測完，拿答案和下一組真的做了幾下比，再決定要不要改這幾個比例

import { WORKOUTS, isWorkout } from './workouts.js';
import { judgedCount } from './session.js';
import { isTest } from './strict.js';

export const EFFORTS = ['hard', 'right', 'easy'];
// 問的那一句和三個答案（由累到輕鬆；短到手機上一行放得下）。計次問還剩幾下；棒式、課表（一次做了好幾個動作）沒有「幾下」，問感覺
const FEEL = { hard: '很累', right: '剛好', easy: '很輕鬆' };
export const ASK = {
    reps: { text: '還能再做幾下？', hard: '0～1', right: '2～3', easy: '4 以上' },
    hold: { text: '撐完覺得怎樣？', ...FEEL },
    plan: { text: '做完覺得怎樣？', ...FEEL }
};
// 課表做完回答之後寫的：下次怎麼排（plan.js 的 suggestStep 照這個答案排）
export const PLAN_NOTED = { hard: '記下了：下次不加，照今天的量做', right: '記下了：下次做得好的那幾項多一點', easy: '記下了：下次做得好的那幾項多加一些' };
// 紀錄裡存的答案（可能是舊的沒有、或被改過）
export const savedEffort = s => (s && EFFORTS.includes(s.effort) ? s.effort : null);

// 做得好：八成以上到位、八成以上沒有錯誤（和教練建議「做得好」的說法一致）；一半以上有錯誤算要先把動作做好
const GOOD = 0.8, POOR = 0.5;
// 這組的動作：'good'、'ok'、'poor'；全部只數次數、只計時的（看不到姿勢）是 'unknown'
export function formOf(s) {
    const judged = judgedCount(s);
    if (!judged) return 'unknown';
    if (WORKOUTS[s.workout].kind === 'hold') return s.clean === judged ? 'good' : 'ok';
    if (s.clean / judged < POOR) return 'poor';
    return s.clean / judged >= GOOD && s.good / judged >= GOOD ? 'good' : 'ok';
}

// 沒有紀錄時從幾下開始（課表用）：實測模式做對的一組是 10 下（10/20 受測者 A、B 都做得完）；伏地挺身比較吃力少 2 下；
//   棒式用組員 10/25 提的目標（10、20、30、40 秒）裡第二個。做不到一半又很累，就是太難了（drills.js）
export const PLAN_START = { squat: 10, pushup: 8, plank: 20, lunge: 10 };

// 建議的範圍：一組最多排到 30 下、120 秒（自己多做沒關係，只是不會叫人再加）；棒式最少 10 秒：最後 5 秒要倒數，太短倒數講不完
export const SET_RANGE = { reps: [3, 30], hold: [10, 120] };
const HOLD_STEP = 5;                                          // 棒式以 5 秒為一格：數字好記、倒數也整齊
const upTo = (n, more, kind) => Math.max(n, Math.min(more, SET_RANGE[kind][1]));
const down5 = sec => Math.floor(Math.floor(sec) / HOLD_STEP) * HOLD_STEP;
const tenth = (n, share, least) => Math.max(least, Math.round(n * share));

// 下次（改天）做幾下、撐幾秒。動作做得好才加：剛好或沒回答多一成，還很輕鬆多兩成；快做到底了就一樣多
//   動作不好先不加；一半以上有錯誤先少做兩成。只做 1、2 下的下次也從 3 下開始（SET_RANGE）
export function nextTime(s) {
    const form = formOf(s), effort = savedEffort(s), kind = WORKOUTS[s.workout].kind, hold = kind === 'hold';
    const n = hold ? down5(s.best) : s.count;
    const goal = form === 'poor' ? Math.round(n * 0.8)
        : form !== 'good' || effort === 'hard' ? n
        : upTo(n, n + (hold ? (effort === 'easy' ? 2 : 1) * HOLD_STEP : effort === 'easy' ? tenth(n, 0.2, 2) : tenth(n, 0.1, 1)), kind);
    return Math.max(SET_RANGE[kind][0], goal);
}

// 下一組（休息完馬上做）做幾下、撐幾秒，休息幾秒。goal：使用者自己設的目標，有設就照他的
//   休息：研究說休息長短對效果沒有一致的影響，但是休息久一點，下一組做得到的下數比較多（docs/standards.md），所以越累休息越久
export const REST = { hard: 120, right: 90, easy: 60 };
export function nextSet(s, effort, goal = null) {
    const form = formOf(s), hold = WORKOUTS[s.workout].kind === 'hold';
    const n = hold ? down5(s.best) : s.count, less = hold ? n - HOLD_STEP : Math.round(n * 0.8);
    const least = hold ? SET_RANGE.hold[0] : 1;
    const out = { rest: REST[effort] };
    if (goal !== null) return { ...out, goal, why: '照你設的目標' };
    if (form === 'poor') return { ...out, goal: Math.max(least, less), why: '先把動作做好' };
    if (effort === 'hard') return { ...out, goal: Math.max(least, less), why: '留一點力氣，動作才不會跑掉' };
    if (effort === 'easy' && form === 'good') return { ...out, goal: hold ? upTo(n, n + 2 * HOLD_STEP, 'hold') : upTo(n, n + tenth(n, 0.2, 2), 'reps'), why: '還有力氣，多一點' };
    return { ...out, goal: Math.max(least, n), why: effort === 'right' ? '這樣剛好' : '先把動作做穩' };
}

// 休息幾秒怎麼說：「1 分鐘」「1 分半」「2 分鐘」「45 秒」
export function restText(sec) {
    const m = Math.floor(sec / 60), s = sec % 60;
    if (!m) return s + ' 秒';
    return s === 30 ? m + ' 分半' : s ? m + ' 分 ' + s + ' 秒' : m + ' 分鐘';
}

// ---------- 那一天做得最多的一組 ----------
export const amountOf = s => (WORKOUTS[s.workout].kind === 'hold' ? Math.floor(s.best) : s.count);
const dayOf = ms => { const d = new Date(ms); return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate(); };
// 上次運動那一天，這個動作做得最多的一組：{ best, sets（那天做了幾組）}；沒有紀錄回傳 null
//   為什麼不看最後一組：連著做好幾組，後面累了本來就會少幾下，照最後一組排只會越排越少
//   測驗不看（12/24，strict.js）：一分鐘做越多越好的下數，拿來排平常的一組太多了
export function lastBest(workoutId, history) {
    if (!isWorkout(workoutId)) return null;
    const list = (Array.isArray(history) ? history : []).filter(s => s && s.workout === workoutId && !isTest(s)).reverse();
    if (!list.length) return null;
    const day = list.filter(s => dayOf(s.date) === dayOf(list[0].date));
    return { best: day.reduce((a, b) => (amountOf(b) > amountOf(a) ? b : a)), sets: day.length };
}

// ---------- 把答案記進這一次的紀錄 ----------
const KEY = 'workoutHistory';
// 用動作和開始時間找（課表一次記好幾筆）。只存在這台裝置：js/cloud/sync.js 的白名單沒有這一欄
export function saveEffort(sessions, effort) {
    if (!EFFORTS.includes(effort)) return;
    for (const s of sessions) s.effort = effort;
    try {
        const list = JSON.parse(localStorage.getItem(KEY) || '[]');
        if (!Array.isArray(list)) return;
        for (const s of sessions) {
            const hit = [...list].reverse().find(x => x && x.workout === s.workout && x.date === s.date);
            if (hit) hit.effort = effort;
        }
        localStorage.setItem(KEY, JSON.stringify(list));
    } catch (err) { /* 存不了就只在畫面上用 */ }
}
