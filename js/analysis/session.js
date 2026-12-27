// 運動總結：一次運動（開鏡頭到關鏡頭，或換動作之前）做了幾下、品質怎麼樣，並和上一次同一個動作比較
// 紀錄存在這台裝置上（最多 300 次）；打開「雲端同步」才會存一份到雲端（js/cloud/）；首頁顯示「這次運動」和「運動紀錄」

import { minuteText, sameSort, savedStrict, strictName, strictNews } from './strict.js';
import { WORKOUTS, isWorkout, formatSeconds } from './workouts.js';
import { errorShort, errorRule, whyText } from './form.js';
import { sameDepthRule } from './squat.js';
import { goalLine } from './goal.js';
import { hasKnees } from './front-count.js';
import { repSeconds } from './reps.js';
import { averagePhases, savedPhases, phasesText } from './phases.js';
import { sidesOf } from './sides.js';
import { rateChanged } from './progress.js';
import { lastWord } from './set-number.js';
import { learnedIn } from './learned.js';

const KEY = 'workoutHistory';
// 這台裝置留幾次。一次開鏡頭做的每個動作各算一次：智慧課表四個動作做 3 輪就是 12 次，以前留 50 次，練四天就把上禮拜的擠掉了，
//   「比上次測驗多 2 下」「最近 7 天」就沒得比。一次約 0.6 KB，300 次不到 200 KB（瀏覽器給 5 MB）
export const HISTORY_MAX = 300;
// 一下超過 10 秒算中途停住（蹲著不動、去拿東西）：不算進「每下約幾秒」（10/28 保養），不然停 40 秒的一下會讓 9 下的平均變成 6 秒
// 10/20 實測最慢的一下 5.3 秒（B 故意腳跟離地的第一下）；每一下的圖表的平均線、疲勞分析也用這個（rep-series.js、fatigue.js）
export const PAUSE_REP = 10;

export const errorName = errorShort;
const isNum = v => typeof v === 'number' && Number.isFinite(v);

// 有判斷姿勢的下數：正面也數（12/14，js/analysis/front-count.js）的那幾下只數次數，沒有角度、深度，也沒判斷錯誤
//   「到位比例」「沒有錯誤的比例」都用這個當分母，不然正面做越多比例越低；舊的紀錄沒有 front，當作 0
export const frontCount = s => (s && Number.isInteger(s.front) && s.front > 0 ? s.front : 0);
export const judgedCount = s => s.count - frontCount(s);
// 面對手機的那幾下裡，看了膝蓋有沒有內夾的（12/24，深蹲正對手機）；舊的紀錄、雲端的紀錄沒有，當作 0
//   只存在這台裝置，不上傳雲端。不算進「沒有錯誤的比例」：只看了膝蓋，不知道蹲多深、上身有沒有太前傾
export const kneesCount = s => (s && Number.isInteger(s.knees) && s.knees > 0 && s.knees <= frontCount(s) ? s.knees : 0);
// 太淺、沒有算的有幾下（12/27，reps.js 的 tried）：不在次數裡，成績單、教練建議要說。只存在這台裝置；舊的紀錄沒有、被改壞的當作 0
export const missesCount = s => (s && Number.isInteger(s.misses) && s.misses > 0 && s.misses <= 1000 ? s.misses : 0);

// workoutId：哪個動作；items：counter.reps（計次）或 counter.holds（棒式）；startMs、endMs：開始、結束的時間（Date.now()）
// 沒有做任何一下（或撐不到一次）回傳 null
export function summarize(workoutId, items, startMs, endMs) {
    const w = isWorkout(workoutId) ? WORKOUTS[workoutId] : null;
    if (!w || !w.kind || !items || !items.length) return null;
    const errors = {};
    const peaks = {};   // 每種錯誤最嚴重的數字（度或 %，說出原因用；只存在這台裝置，不上傳雲端）
    let clean = 0;
    for (const it of items) {
        const list = it.errors || [];
        // 正面數的那幾下沒有判斷錯誤，不算「沒有錯誤」
        if (!list.length && !it.front) clean++;
        for (const id of list) {
            errors[id] = (errors[id] || 0) + 1;
            const v = it.peaks ? it.peaks[id] : undefined;
            if (isNum(v) && !(peaks[id] >= v)) peaks[id] = v;
        }
    }
    const s = { workout: workoutId, date: startMs, minutes: Math.max(0, (endMs - startMs) / 60000), count: items.length, clean, errors };
    if (Object.keys(peaks).length) s.peaks = peaks;
    const learned = learnedIn(workoutId, items);      // 前面有錯、後來就改過來的（12/24）
    if (learned.length) s.learned = learned;
    if (w.kind === 'hold') {
        // 無條件捨去：和鏡頭畫面上的秒數、每一次的提示（「撐了 0:12」）一樣，12.6 秒不會在總結變成 13 秒
        s.seconds = items.map(h => Math.floor(h.seconds));
        s.best = Math.max(...s.seconds);
        s.total = s.seconds.reduce((a, b) => a + b, 0);
        // 面對手機、只計時的那幾次（12/23）：和計次一樣另外記 front（有才記）
        const front = items.filter(h => h.front).length;
        if (front) s.front = front;
    } else {
        // 正面也數的那幾下（12/14）另外記 front（有才記，舊的格式不變）；到位幾下、最低和平均的角度只算有角度的那幾下
        // 全部都是正面數的：沒有最低、平均的角度（best、average 不記）
        const angled = items.filter(r => !r.front);
        if (angled.length < items.length) s.front = items.length - angled.length;
        const knees = items.filter(hasKnees).length;
        if (knees) s.knees = knees;
        s.good = angled.filter(r => r.depth === 'good').length;
        s.close = angled.filter(r => r.depth === 'close').length;
        s.shallow = angled.filter(r => r.depth === 'shallow').length;
        const mins = angled.map(r => r.min);
        if (mins.length) {
            s.best = Math.round(Math.min(...mins));
            s.average = Math.round(mins.reduce((a, b) => a + b, 0) / mins.length);
        }
        // 每一下花幾秒（從彎下去到站起來）；中途停住的不算，每一下都停住的話只好全部算
        // 比的是四捨五入到 0.1 秒的數字（和每一下的表格一樣：表格寫 10 秒的那一下不算停住）
        const normal = items.filter(r => Math.round(repSeconds(r) * 10) / 10 <= PAUSE_REP);
        const use = normal.length ? normal : items;
        s.tempo = Math.round(use.reduce((a, r) => a + repSeconds(r), 0) / use.length * 10) / 10;
        // 平均下去、停、上來幾秒（12/24，phases.js）；一半以上看不出來就沒有。只存在這台裝置
        const phases = averagePhases(use, s.tempo);
        if (phases) s.phases = phases;
        // 弓箭步左腳在前、右腳在前各蹲多深（12/24，sides.js）；兩邊都 3 下以上才有。只存在這台裝置
        const sides = sidesOf(items);
        if (sides) s.sides = sides;
        // 和示範動作的相似度（similarity.js）平均幾分
        const sims = items.map(r => r.similarity).filter(v => v !== null && v !== undefined);
        s.similarity = sims.length ? Math.round(sims.reduce((a, b) => a + b, 0) / sims.length) : null;
    }
    return s;
}

// 和前一次同一個動作比較：回傳幾句話（例如「比上次多 2 下」；幾分鐘前剛做完的寫「比上一組多 2 下」），第一次做回傳空陣列
export function compare(s, previous) {
    if (!s || !previous) return [];
    if (savedStrict(s)) return [strictNews(s, [previous]).text];
    const out = [], word = lastWord(s, previous);
    const unit = WORKOUTS[s.workout].kind === 'hold' ? '次' : '下';
    if (WORKOUTS[s.workout].kind === 'hold') {
        const d = s.best - previous.best;
        out.push(d > 0 ? '最久撐了 ' + formatSeconds(s.best) + '，比' + word + '多 ' + d + ' 秒' : d < 0 ? '最久撐了 ' + formatSeconds(s.best) + '，比' + word + '少 ' + -d + ' 秒' : '最久撐的秒數和' + word + '一樣');
    } else {
        const d = s.count - previous.count;
        out.push(d > 0 ? '比' + word + '多 ' + d + ' ' + unit : d < 0 ? '比' + word + '少 ' + -d + ' ' + unit : '次數和' + word + '一樣');
        // 到位比例只算側面數的（正面數的沒有深度）；有一次全部是正面數的就不比
        if (judgedCount(s) && judgedCount(previous)) {
            const rate = x => Math.round(x.good / judgedCount(x) * 100);
            const r = rate(s), p = rate(previous);
            // 差距大過誤差才說進步（12/24，progress.js）：一組 10 下，多一兩下到位就差兩成
            const real = rateChanged({ k: previous.good, n: judgedCount(previous) }, { k: s.good, n: judgedCount(s) });
            out.push('到位比例 ' + r + '%' + (!sameDepthRule(s.workout, s.date, previous.date) ? '（12/24 起要蹲到大腿平行才算，比較嚴，先不和上次比）' : r === p ? '，和' + word + '一樣' : !real ? '（' + word + ' ' + p + '%，差距還在誤差裡）' : r > p ? '，比' + word + '進步 ' + (r - p) + '%' : '，比' + word + '少 ' + (p - r) + '%'));
        }
    }
    // 沒有錯誤的比例也只算有判斷姿勢的
    if (judgedCount(s) && judgedCount(previous)) {
        const cleanRate = x => Math.round(x.clean / judgedCount(x) * 100);
        const c = cleanRate(s), pc = cleanRate(previous);
        if (c !== pc) out.push('沒有錯誤的比例 ' + c + '%（' + word + ' ' + pc + '%）');
    }
    return out;
}

// 最低幾度。深蹲寫清楚是膝蓋：到不到位看的是大腿（squat.js），兩個數字不是同一件事
export const lowestText = s => (s.workout === 'squat' ? '膝蓋' : '') + '最低 ' + s.best + '°';

// 總結寫成幾行字（首頁「這次運動」用）
// 一次運動的一句話（11/8 追加）：「深蹲 8 下」、棒式「棒式 2 次（最久 0:26）」；AI 全自動的總結、重播分析的分段共用
export function shortLine(s) {
    const w = WORKOUTS[s.workout];
    return w.name + ' ' + s.count + (w.kind === 'hold' ? ' 次（最久 ' + formatSeconds(s.best) + '）' : ' 下');
}

// AI 全自動做了哪幾段（首頁結束時的總結、重播分析的分段共用）：list 每一段 { workout, count, best }（summarize 的結果）
//   6 段以內照順序接起來：「深蹲 8 下 → 伏地挺身 6 下」；note(i)：第 i 段後面加的字（重播分析的 AI 評分平均）
//   超過 6 段每種加起來：「深蹲 17 段共 204 下、伏地挺身 17 段共 136 下」（棒式「棒式 2 段共 3 次（最久 0:26）」），不加 note
//   （11/8 保養：AI 全自動運動 30 分鐘、換了 51 次動作，照順序接起來有 574 個字）
export const AUTO_LIST_MAX = 6;
export function autoList(list, note = () => '') {
    if (list.length <= AUTO_LIST_MAX) return list.map((s, i) => shortLine(s) + note(i)).join(' → ');
    const groups = [];
    for (const s of list) {
        let g = groups.find(x => x.workout === s.workout);
        if (!g) groups.push(g = { workout: s.workout, n: 0, count: 0, best: 0 });
        g.n++;
        g.count += s.count;
        if (s.best > g.best) g.best = s.best;
    }
    return groups.map(g => {
        const w = WORKOUTS[g.workout];
        return w.name + ' ' + g.n + ' 段共 ' + g.count + (w.kind === 'hold' ? ' 次（最久 ' + formatSeconds(g.best) + '）' : ' 下');
    }).join('、');
}

export function describe(s) {
    const w = WORKOUTS[s.workout];
    const lines = [], test = savedStrict(s);
    // 測驗（12/24，strict.js）：先寫合格幾下，下面才是全部做了幾下
    if (test) lines.push(strictName(s) + ' ' + minuteText(test.seconds) + '：合格 ' + test.valid + ' 下');
    if (w.kind === 'hold') {
        const front = frontCount(s);
        lines.push(w.name + ' ' + s.count + ' 次，最久 ' + formatSeconds(s.best) + '，總共 ' + formatSeconds(s.total)
            + (front && front < s.count ? '；面對手機只計時的 ' + front + ' 次' : ''));
    } else {
        // 只數次數的那幾下（12/14 正面也數；12/22 伏地挺身看不到手肘時也是），另外寫；全部都是的話沒有深度、角度
        //   正對手機看了膝蓋的（12/24）：不是只數次數，寫看得到膝蓋的是幾下
        const front = frontCount(s), judged = judgedCount(s), knees = kneesCount(s);
        lines.push(w.name + ' ' + s.count + ' 下：' + [judged ? '到位 ' + s.good + '、再低一點 ' + s.close + '、太淺 ' + s.shallow : '',
            !front ? '' : !knees ? '只數次數的 ' + front + ' 下' : '面對手機的 ' + front + ' 下' + (knees === front ? '只看膝蓋' : '，看得到膝蓋的 ' + knees + ' 下')].filter(Boolean).join('；'));
        // 相似度是 0～100 的數字才寫（10/24 安全複查：存的紀錄被改過時，以前會寫出「相似 [object Object]%」）
        const sim = s.similarity;
        lines.push((isNum(s.best) && isNum(s.average) ? lowestText(s) + '、平均 ' + s.average + '°，' : '') + '每下約 ' + s.tempo + ' 秒' + (savedPhases(s) ? '（' + phasesText(s.phases) + '）' : '')
            + (isNum(sim) && sim >= 0 && sim <= 100 ? '；和示範動作相似 ' + Math.round(sim) + '%' : ''));
    }
    // 計次準確率（10/20）：填了實際做幾下才有這一行
    if (countsReps(s) && isCount(s.actual) && s.actual <= ACTUAL_MAX) {
        lines.push('你數的 ' + s.actual + ' 下，網站算 ' + s.count + ' 下：計次準確率 ' + countAccuracy(s.count, s.actual) + '%');
    }
    // 自訂目標（10/25，js/analysis/goal.js）：設了目標才有這一行；存的值不對（被改過）就不寫
    const goal = goalLine(s);
    if (goal) lines.push(goal);
    // 只寫認得的錯誤（舊版的代號、被改過的名字不寫；雲端上傳也一樣不收，見 js/cloud/sync.js）
    const errs = Object.entries(s.errors).filter(([id]) => errorRule(s.workout, id)).sort((a, b) => b[1] - a[1]);
    // 只數次數的那幾下沒判斷錯誤：全部都是就寫「看不到姿勢」，有判斷的寫「看得到姿勢的每一下」
    const front = frontCount(s), knees = kneesCount(s);
    lines.push(errs.length
        ? '要注意：' + errs.map(([id, n]) => errorName(id) + ' ' + n + ' ' + (w.kind === 'hold' ? '次' : '下')).join('、')
        : front && front === s.count ? (knees ? '膝蓋都沒有往內夾；側身才看得到蹲多深、上身有沒有太前傾' : '看不到姿勢，沒有判斷錯誤')
            : (front ? '看得到姿勢的' : '') + '每一' + (w.kind === 'hold' ? '次' : '下') + '都沒有偵測到錯誤' + (knees ? '，面對手機的膝蓋也沒有往內夾' : ''));
    // 說出原因（10/19）：每種錯誤最嚴重的時候量到多少、門檻多少，實測時看得出是門檻太嚴還是真的做錯
    // 舊的紀錄沒有 peaks、被改過的不是數字：那一種就不寫
    const peaks = s.peaks && typeof s.peaks === 'object' ? s.peaks : {};
    for (const [id] of errs) {
        const rule = errorRule(s.workout, id);
        const text = rule && Object.prototype.hasOwnProperty.call(peaks, id) ? whyText(rule, peaks[id]) : '';
        if (text) lines.push('最嚴重的一下：' + text);
    }
    return lines;
}

// ---------- 計次準確率（10/20）：關鏡頭後填「實際做了幾下」，和網站算的比 ----------
// 實測時用：網站算 9 下、自己數 10 下 → 準確率 90%
// 只存在這台裝置的紀錄裡（actual 欄位），不上傳雲端：js/cloud/sync.js 的白名單沒有這一欄
export const ACTUAL_MAX = 999;

// 這一次是計次的動作（深蹲、伏地挺身、弓箭步）才填實際次數；棒式是計時
export const countsReps = s => !!s && isWorkout(s.workout) && WORKOUTS[s.workout].kind === 'reps';

// 使用者填的字 → 整數；不是 0～999 的整數（空白、9.5、-1、1e3、abc）回傳 null
// 中文輸入法打出來的全形數字（１０）也認得
export function parseActual(text) {
    const t = String(text ?? '').trim().replace(/[０-９]/g, c => String(c.charCodeAt(0) - 0xFF10));
    return /^\d{1,3}$/.test(t) ? Number(t) : null;
}

// 準確率（%）：1 − |網站算的 − 實際| ÷ 實際，最低 0%；實際 0 下時網站也算 0 下才是 100%
export function countAccuracy(counted, actual) {
    if (actual === 0) return counted === 0 ? 100 : 0;
    return Math.max(0, Math.round((1 - Math.abs(counted - actual) / actual) * 100));
}

// 把實際次數記到這一次的紀錄（用動作和開始時間找）；s 也一起改，總結重新寫的時候就有這一行
export function setActual(s, actual) {
    s.actual = actual;
    try {
        const list = JSON.parse(localStorage.getItem(KEY) || '[]');
        if (!Array.isArray(list)) return;
        // 從最新的往回找（不用 findLast：iPhone iOS 15.0～15.3 沒有）
        const hit = [...list].reverse().find(x => x && x.workout === s.workout && x.date === s.date);
        if (!hit) return;
        hit.actual = actual;
        localStorage.setItem(KEY, JSON.stringify(list));
    } catch (err) { /* 存不了就只在畫面上顯示 */ }
}

// ---------- 紀錄（這台裝置的 localStorage） ----------
export function loadHistory() {
    try {
        const list = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(list) ? list.filter(validSession) : [];
    } catch (err) {
        return [];
    }
}
// 紀錄可能是舊版存的、被改過或損壞的：欄位不對的那一筆不用（不然總結、比較會出現 NaN 或讓首頁出錯）
const isCount = v => Number.isInteger(v) && v >= 0;
export function validSession(s) {
    if (!s || typeof s !== 'object' || !isWorkout(s.workout) || !WORKOUTS[s.workout].kind) return false;
    if (!isCount(s.count) || !s.count || !isCount(s.clean) || s.clean > s.count || !isNum(s.date)) return false;
    if (!s.errors || typeof s.errors !== 'object' || Array.isArray(s.errors) || !Object.values(s.errors).every(isCount)) return false;
    // 正面也數（12/14；棒式 12/23 起）：front 有的話要是 1～count 的整數；到位＋再低一點＋太淺＋正面＝總下數；全部是正面數的沒有最低、平均的角度
    if (s.front !== undefined && !(isCount(s.front) && s.front > 0 && s.front <= s.count)) return false;
    if (s.knees !== undefined && !kneesCount(s)) return false;     // 看了膝蓋的（12/24）：1～front 的整數
    const front = frontCount(s);
    if (WORKOUTS[s.workout].kind === 'hold') return isNum(s.best) && isNum(s.total) && s.clean <= s.count - front;
    if (![s.good, s.close, s.shallow].every(isCount) || s.good + s.close + s.shallow + front !== s.count || !isNum(s.tempo)) return false;
    if (s.clean > s.count - front) return false;
    return front === s.count ? s.best === undefined && s.average === undefined : [s.best, s.average].every(isNum);
}
// 上一次同一個動作的；測驗和平常的分開找（12/24，strict.js 的 sameSort）。list：這一次以前的，舊的在前面
export const previousOf = (s, list) => [...list].reverse().find(x => sameSort(s, x)) || null;

// 存一次，回傳上一次同一個動作的總結（沒有的話 null）
export function saveSession(s) {
    const list = loadHistory();
    const previous = previousOf(s, list);
    list.push(s);
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(-HISTORY_MAX))); } catch (err) { /* 存不了就算了 */ }
    return previous;
}
export function clearHistory() {
    try { localStorage.removeItem(KEY); } catch (err) { /* 沒關係 */ }
}
