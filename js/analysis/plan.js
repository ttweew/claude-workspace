// 智慧課表（11/14 使用者要求：再加一些 AI 的功能和方便性）：照這台裝置上的運動紀錄排一套，
// 做完一項自動換下一項，全程用講的帶；人站在 2～3 公尺外，從頭到尾不用碰手機
//   怎麼排是固定的規則（不是模型）：看每個動作上一次做了幾下、做得好不好，決定這次多做一點、一樣多，還是先少做把動作做好；
//     沒有紀錄的動作用起步的下數；首頁「目標」卡片設了目標的動作照使用者設的
//   弱點提醒：最近幾次同一種錯誤出現 2 下以上，開始那一項時多講一句（「記得胸口挺起來」）
//   運動中每一下的 AI 判斷、AI 評分照舊（js/analysis/ai-judge.js），做完一項講這一項的 AI 評分平均
// 這個檔案只決定排什麼、進行到第幾項、卡片和語音要說什麼；換動作、講話在 js/pages/main.js，首頁的卡片在 js/ui/plan-card.js

import { WORKOUTS } from './workouts.js';
import { goalKind, goalText, validGoal } from './goal.js';
import { errorRule, errorShort } from './form.js';
import { judgedCount, kneesCount } from './session.js';
import { PLAN_START, SET_RANGE, amountOf, formOf, lastBest, nextTime, restText, savedEffort } from './sets.js';
import { easyWords } from './drills.js';
import { StepStart } from './plan-start.js';

// 順序：站著的（深蹲）→ 趴著的（伏地挺身、棒式連著做，不用起來又趴下）→ 站著的（弓箭步）
export const PLAN_ORDER = ['squat', 'pushup', 'plank', 'lunge'];
// 課表每一項的範圍：四項連著做，單項不排太多（紀錄裡做過 50 下的人，課表也只排到 30 下）
export const PLAN_RANGE = SET_RANGE;
// 換下一項之後人一到位就開始數（plan-start.js），所以卡片和語音都說「怎樣就開始」，不用等「開始」
const START = { squat: '站好就開始', pushup: '趴好就開始', plank: '撐好就開始計時', lunge: '站好就開始' };
// 弱點提醒看最近幾次、同一種錯誤加起來幾下才提醒（和教練建議一樣：只出現一下可能是偵測跳一下）
const FOCUS_SESSIONS = 3;
const FOCUS_MIN = 2;
const PICKS_KEY = 'planPicks', ROUNDS_KEY = 'planRounds';
// 做幾輪（12/24，docs/benchmark.md 第 10 項）：一輪是勾選的動作各做一次。同一個動作做兩組比一組有效（ACSM 2026，docs/standards.md）；
//   輪著做，不是同一個動作連做兩組：練腿的時候手在休息，總時間比較短
export const PLAN_ROUNDS = [1, 2, 3];
export const ROUND_REST = 60;       // 每一輪中間休息幾秒：手腳輪流練，已經有休息到
const REST_SOON = 10;               // 剩幾秒時講下一項是什麼
const REST_EARLY = 5;               // 最後幾秒就開始看：站好了、提早開始做的那一下也算

const has = (obj, key) => !!obj && Object.prototype.hasOwnProperty.call(obj, key);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const unitOf = id => (goalKind(id) === 'hold' ? ' 秒' : ' 下');

// 這個動作最近的紀錄（新的在前面）；history 是 js/analysis/session.js 的 loadHistory()（舊的在前面、已經檢查過格式）
function recent(workoutId, history) {
    return (Array.isArray(history) ? history : []).filter(s => s && s.workout === workoutId).reverse();
}

// 弱點：最近 3 次這個動作裡加起來最多的那種錯誤（2 下以上才算）；沒有回傳 null
// 紀錄可能被改過：錯誤的代號要是這個動作真的有的規則（errorRule），不認得的不算
export function focusOf(workoutId, history) {
    const list = recent(workoutId, history).slice(0, FOCUS_SESSIONS);
    const sum = new Map();
    for (const s of list) {
        for (const id of Object.keys(s.errors || {})) {
            const n = s.errors[id];
            if (!errorRule(workoutId, id) || !Number.isInteger(n) || n <= 0) continue;
            sum.set(id, (sum.get(id) || 0) + n);
        }
    }
    let best = null;
    for (const [id, count] of sum) if (count >= FOCUS_MIN && (!best || count > best.count)) best = { id, count };
    return best ? { ...best, sessions: list.length } : null;
}

// 一項：{ workout, goal（幾下或幾秒）, why（給人看的理由）, focus（弱點，沒有是 null） }；不是課表裡的動作回傳 null
// checked：體檢看到的弱點（checkup.js 的 checkFocus），運動紀錄裡沒有弱點時才用
export function suggestStep(workoutId, history = [], goals = {}, checked = null) {
    if (!PLAN_ORDER.includes(workoutId)) return null;
    const hold = goalKind(workoutId) === 'hold';
    const unit = unitOf(workoutId);
    const range = PLAN_RANGE[hold ? 'hold' : 'reps'];
    const focus = focusOf(workoutId, history) || checked;
    // 使用者自己設了目標：照設的（他比規則清楚自己要做多少）
    if (has(goals, workoutId) && validGoal(workoutId, goals[workoutId])) {
        return { workout: workoutId, goal: goals[workoutId], why: '照你設的目標', focus };
    }
    // 看上次運動那天做得最多的一組；多做幾下、少做幾下的規則在 sets.js（成績單寫的「下次做幾下」是同一個數字）
    const found = lastBest(workoutId, history);
    if (!found) return { workout: workoutId, goal: PLAN_START[workoutId], why: (recent(workoutId, history).length ? '只做過測驗，先從 ' : '還沒有紀錄，先從 ') + PLAN_START[workoutId] + unit + '開始', focus };
    const last = found.best, done = amountOf(last), judged = judgedCount(last), form = formOf(last), effort = savedEffort(last);
    const goal = clamp(nextTime(last), range), good = form === 'good';
    const step = why => ({ workout: workoutId, goal, why, focus });
    if (hold) {
        const head = '上次最久 ' + done + ' 秒';
        // 面對手機、只計時的（12/23）沒判斷姿勢：不知道撐得穩不穩，撐一樣久
        if (!judged) return step(head + '，只計時、看不到姿勢；這次側身做，網站才能判斷');
        if (goal > done) return step(head + (good && done >= range[0] ? (effort === 'easy' ? '、你說很輕鬆，這次 ' : '、撐得穩，這次 ') : '，這次試試 ') + goal + ' 秒');
        if (done >= range[1]) return step(head + (good ? '、撐得穩' : '') + '；課表每一項最多 ' + range[1] + ' 秒');
        return step(head + (good ? '、你說很累，這次 ' + goal + ' 秒就好' : '、姿勢有跑掉，這次 ' + goal + ' 秒、撐穩一點'));
    }
    const head = '上次' + (found.sets > 1 ? '最多的一組 ' : ' ') + done + ' 下';
    // 只數次數的那幾下（12/14 正面也數）沒判斷姿勢，比例只算有判斷的；全部都是就不知道做得好不好，做一樣多
    if (!judged) return step(head + '都' + (kneesCount(last) ? '面對手機做；這次側身，才看得到蹲多深' : '只數次數、看不到姿勢；這次側身做，網站才能判斷'));
    const bad = judged - last.clean;
    if (done > range[1]) return step(head + '；課表每一項最多 ' + range[1] + ' 下');
    if (goal > done) return step(good ? head + (effort === 'easy' ? '、你說還有力氣，多 ' : '、做得不錯，多 ') + (goal - done) + ' 下' : head + '，這次試試 ' + goal + ' 下');
    if (goal < done) return step(head + '有 ' + bad + ' 下要注意，先少做幾下、把動作做好');
    if (good && effort === 'hard') return step(head + '、你說快做到底了，這次一樣多就好');
    if (good) return step(head + '、做得不錯；課表每一項最多 ' + range[1] + ' 下');
    if (form === 'poor') return step(head + '有 ' + bad + ' 下要注意，這次做一樣多、把動作做好');
    return step(head + '，這次做一樣多、做得更好');
}

// 上次太難的（做不到起步的一半、又說快沒力了）：先說可以怎麼做（12/24，docs/benchmark.md 第 8 項：太難就換簡單的版本，要用椅子會先說）
const withEasy = (step, history) => {
    const found = lastBest(step.workout, history), easy = found ? easyWords(step.workout, amountOf(found.best), savedEffort(found.best)) : '';
    return easy ? { ...step, easy } : step;
};

// 整套課表：照固定的順序，只排勾選的動作（picks 裡不認得的不理）
export function suggestPlan(history = [], goals = {}, picks = PLAN_ORDER, checked = () => null) {
    const list = Array.isArray(picks) ? picks : PLAN_ORDER;
    return PLAN_ORDER.filter(id => list.includes(id)).map(id => withEasy(suggestStep(id, history, goals, checked(id)), history));
}

// 「深蹲 11 下」
export const stepText = step => WORKOUTS[step.workout].name + ' ' + goalText(step.workout, step.goal);
// 「深蹲 11 下 → 伏地挺身 8 下 → 棒式 25 秒 → 弓箭步 10 下」
export const planLine = steps => steps.map(stepText).join(' → ');
// 弱點那一句（卡片上）：「最近 3 次有 5 下上身前傾」；沒有回傳 ''
export function focusText(step) {
    const f = step.focus;
    if (!f) return '';
    const unit = goalKind(step.workout) === 'hold' ? ' 次' : ' 下';
    return (f.check ? '體檢時' : f.sessions > 1 ? '最近 ' + f.sessions + ' 次' : '上次') + '有 ' + f.count + unit + errorShort(f.id);
}
// 開始這一項時講的：「課表開始：深蹲 11 下」「下一個：伏地挺身 8 下，趴好就開始」，有弱點時加「，記得胸口挺起來」
//   上次太難的加「，太累就跪著做」（12/24），這時候不講弱點：一次只講一件事
export function stepSpeech(step, first) {
    const rule = step.focus ? errorRule(step.workout, step.focus.id) : null;
    return (first ? '課表開始：' : '下一個：') + stepText(step) + (first ? '' : '，' + START[step.workout]) + (step.easy ? '，' + step.easy : rule && rule.speech ? '，記得' + rule.speech : '');
}

// 做完一輪：「第 1 輪完成，休息 1 分鐘」；休息剩 10 秒：「再 10 秒：深蹲 11 下，站好準備」
const READY = { squat: '站好準備', pushup: '趴好準備', plank: '撐好準備', lunge: '站好準備' };
export const restSpeech = step => '第 ' + (step.round - 1) + ' 輪完成，休息 ' + restText(step.rest);
export const soonSpeech = step => '再 ' + REST_SOON + ' 秒：' + stepText(step) + '，' + READY[step.workout];

// 勾選要做哪幾項（存在這台裝置上）：存的值可能被改過，只留課表裡有的動作；一項都沒有（或沒存過）就是四項都做
export function loadPlanPicks() {
    try {
        const saved = JSON.parse(localStorage.getItem(PICKS_KEY) || 'null');
        if (Array.isArray(saved)) {
            const picks = PLAN_ORDER.filter(id => saved.includes(id));
            if (picks.length) return picks;
        }
    } catch (err) { /* 壞掉就當沒存過 */ }
    return [...PLAN_ORDER];
}
export function savePlanPicks(picks) {
    const list = PLAN_ORDER.filter(id => Array.isArray(picks) && picks.includes(id));
    try { localStorage.setItem(PICKS_KEY, JSON.stringify(list)); } catch (err) { /* 不能存（無痕模式）就這次有效 */ }
    return list;
}

// 做幾輪（存在這台裝置上）
export function loadPlanRounds() {
    try {
        const v = JSON.parse(localStorage.getItem(ROUNDS_KEY) || 'null');
        return PLAN_ROUNDS.includes(v) ? v : 1;
    } catch (err) {
        return 1;
    }
}
export function savePlanRounds(value) {
    const rounds = PLAN_ROUNDS.includes(value) ? value : 1;
    try { localStorage.setItem(ROUNDS_KEY, JSON.stringify(rounds)); } catch (err) { /* 不能存就這次有效 */ }
    return rounds;
}
// 後面加「，做 2 輪」；一輪不寫
export const roundsText = rounds => (rounds > 1 ? '，做 ' + rounds + ' 輪' : '');

// 進行中的課表：現在第幾項、是不是在準備、是不是在休息、做完了沒
//   做好幾輪時，steps 是全部排開的：每一項記第幾輪（round），第二輪以後的第一項先休息（rest 秒）
//   warm：先暖身（12/24，warmup.js 的 WarmUp）；沒有是 null
export class PlanRun {
    constructor(steps, rounds = 1, warm = null) {
        this.warm = warm;
        this.title = '智慧課表';   // 畫面上卡片的標題
        this.check = false;        // 是不是動作體檢（checkup.js 的 CheckRun）
        const once = (Array.isArray(steps) ? steps : []).filter(Boolean);
        this.rounds = PLAN_ROUNDS.includes(rounds) ? rounds : 1;
        this.once = once;        // 一輪的項目（做完再做一次同一套用）
        this.each = once.length;
        this.steps = Array.from({ length: this.rounds }, (_, r) => once.map((s, i) => ({ ...s, round: r + 1, rest: r && !i ? ROUND_REST : 0 }))).flat();
        this.line = planLine(once) + roundsText(this.rounds);
        this.restEnd = 0;        // 休息到什麼時候（毫秒）；0 是沒在休息
        this.called = '';        // 休息時講到哪了：''、'soon'（剩 10 秒）
        this.index = 0;
        this.start = null;       // 換到這一項之後人到位了沒（plan-start.js）；第一項不用看（和平常選好動作開鏡頭一樣）
        this.arrived = true;     // 到位了：卡片不用再寫「趴好就開始」
        this.finished = !this.steps.length;
        this.waiting = false;    // 這一項做到了（或按了跳過，'skip'），但現在不能換動作（錄製中），等可以換的時候再換
        this.introduced = false; // 第一項講過「課表開始：…」了沒
    }

    // 現在這一項；全部做完是 null
    get step() {
        return this.finished ? null : this.steps[this.index];
    }

    // 下一項；現在是最後一項（或已經做完）是 null
    get next() {
        return this.finished ? null : this.steps[this.index + 1] || null;
    }

    // 這一項做到了沒：value 是現在的下數（棒式是這一次撐的秒數）
    reached(workoutId, value) {
        const s = this.step;
        return !!s && !this.waiting && s.workout === workoutId && Number.isFinite(value) && value >= s.goal;
    }

    // 棒式撐到一半下來了，這一項要不要就這樣結束：課表是再撐一次，做到為止；體檢才會（checkup.js）
    stopped() {
        return false;
    }

    // 開始這一項、整套做完時講的
    speech(step, first) {
        return stepSpeech(step, first);
    }
    doneSpeech() {
        return '課表完成，一共 ' + (this.rounds > 1 ? this.rounds + ' 輪' : this.steps.length + ' 項');
    }

    // 換下一項：回傳換過去的那一項（最後一項做完回傳 null，課表結束）
    advance(now) {
        this.waiting = false;
        if (this.finished) return null;
        this.index++;
        if (this.index >= this.steps.length) {
            this.finished = true;
            this.start = null;
            this.arrived = true;
            return null;
        }
        this.start = new StepStart(this.steps[this.index - 1].workout, this.steps[this.index].workout, now);
        this.arrived = false;
        this.restEnd = this.steps[this.index].rest ? now + this.steps[this.index].rest * 1000 : 0;
        this.called = '';
        return this.steps[this.index];
    }

    // 還要休息幾秒（無條件進位；沒在休息是 0）
    restLeft(now) {
        return this.restEnd > now ? Math.ceil((this.restEnd - now) / 1000) : 0;
    }

    // 還在暖身
    get warming() {
        return !!this.warm && !this.warm.done;
    }

    // 還在暖身、休息，人可以走開：不看站位、不數（休息的最後 5 秒開始看，見 REST_EARLY）
    resting(now) {
        return this.warming || this.restLeft(now) > REST_EARLY;
    }

    // 不休息了：按「跳過休息」、用講的，或已經開始做了
    skipRest() {
        if (!this.restEnd) return false;
        this.restEnd = 0;
        return true;
    }

    // 「跳過…」那顆按鈕的字；現在不能跳過是 ''（不出現；暖身有自己的按鈕）
    //   做不下去的那一項也可以跳過（12/27）：以前只能跳過休息，新手卡在伏地挺身就只能按結束，後面的都不用做了
    skipText() {
        return this.restEnd ? '跳過休息' : this.finished || this.warming ? '' : '跳過這一項';
    }

    // 休息時要講的（每一格問一次，各講一次）：'soon' 剩 10 秒、'go' 休息完了；沒有是 null
    restCall(now) {
        if (!this.restEnd) return null;
        const left = this.restLeft(now);
        if (!left) {
            this.restEnd = 0;
            return 'go';
        }
        if (left > REST_SOON || this.called) return null;
        this.called = 'soon';
        return 'soon';
    }

    // 每一格：pose 是骨架處理的結果。回傳這一格要不要給計次看（換過去、人還沒站好時不看）
    counting(pose, now) {
        return !this.resting(now) && (!this.start || this.start.update(pose, now));
    }

    // 剛做完的這一下算不算這一項的（換過去之後多做的那一下深蹲不算弓箭步）
    counts(rep) {
        return !this.start || this.start.counts(rep);
    }

    // 每一格：posed 是姿勢對了沒（趴著做的要趴好；站著做的一直是 true）。到位了記下來，卡片換成平常的字
    arrive(posed) {
        if (posed && (!this.start || this.start.open)) this.arrived = true;
    }

    // 鏡頭畫面上方卡片的字
    cardText(locked = false) {
        if (this.finished) return '課表完成：' + this.line + '；按「結束」看總結';
        const s = this.step;
        if (this.warming) return '暖身 ' + (this.warm.index + 1) + '／' + this.warm.moves.length + '：' + this.warm.move.name;
        // 休息：剩幾秒寫在次數框（每秒在變，寫在這裡螢幕閱讀器會一直唸）
        if (this.restEnd) return '休息 ' + restText(s.rest) + '，接著第 ' + s.round + ' 輪：' + stepText(s);
        const head = (this.rounds > 1 ? '第 ' + s.round + ' 輪' : '') + '第 ' + (this.index % this.each + 1) + '／' + this.each + ' 項：';
        if (this.waiting) return head + stepText(s) + (this.waiting === 'skip' ? '，要跳過；' : '做到了；') + (locked ? '錄製中不能換下一項（先停止錄製）' : '馬上換下一項');
        if (!this.arrived) return head + stepText(s) + '，' + START[s.workout];
        const focus = focusText(s);
        return head + stepText(s) + (focus ? '；' + focus : '') + (this.next ? '；做到了自動換' + WORKOUTS[this.next.workout].name : '；最後一項');
    }
}
