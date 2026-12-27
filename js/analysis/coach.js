// 教練建議（10/31，計畫書研究目標 3 的「個人化建議」）：每組做完，從這組的數字挑最要緊的兩三點，寫成兩三句建議
//   coachFacts：這組要給教練看的數字（只有數字和動作名稱，沒有影像、沒有骨架座標、沒有時間日期）
//     AI 教練（js/cloud/ai-coach.js）把這些數字給 Gemini；沒打開、沒網路、出錯時用下面的固定句子（fixedAdvice）
//   fixedAdvice：固定句子，照順序挑：最常出現的錯誤 → 沒蹲到位 → 下去太快 → 左右不一樣深 → 疲勞 → 節奏 → 中途卡住；都沒有就說做得好的地方和下一步
//     錯誤的說法用畫面上的紅字（form.js 的 text），和運動中看到、聽到的一樣
import { WORKOUTS, isWorkout, formatSeconds } from './workouts.js';
import { errorRule, errorShort } from './form.js';
import { savedLearned } from './learned.js';
import { fatigueOf } from './fatigue.js';
import { fluencyOf, repList, LIST_MAX } from './fluency.js';
import { stabilityOf } from './stability.js';
import { frontCount, kneesCount, missesCount } from './session.js';
import { savedPhases, FAST } from './phases.js';
import { savedSides, compareSides } from './sides.js';
import { SET_RANGE, amountOf, nextTime, savedEffort } from './sets.js';
import { nextValid, savedStrict } from './strict.js';

export const COACH = {
    MAX_LINES: 3,
    ERROR_REPS: 2,       // 同一種錯誤至少 2 下（或三成以上的下數）才說：只出現一下可能是偵測跳動
    ERROR_SHARE: 0.3,
    GOOD_SHARE: 0.6,     // 到位不到六成才說「再低一點」
    FRONT_SHARE: 0.5     // 正面數的（只數次數、看不到姿勢）佔一半以上，才提醒側身（12/14 正面也數）
};

// 每個動作「到位」怎麼做（說得出來、照著做就好）
const DEPTH_CUE = {
    squat: '蹲到大腿和地面平行，想像往後坐到椅子上',
    pushup: '胸口再靠近地面一點（手肘 95° 以下），身體保持一直線',
    lunge: '後膝往地面放，前後腳的膝蓋都彎到約 90°'
};

// 「再低一點」連續講了幾下還是一樣，換一種說法（12/24，語音用；深蹲照 Kushner 等人的提示「像往後坐到椅子上」，其他照教練影片）
export const DEPTH_AGAIN = { squat: '往後坐，像坐椅子', pushup: '胸口再靠近地板', lunge: '後面的膝蓋往地板放' };

// 成績單「下次先改這一件事」的大字（12/22）：沒有到位時每個動作怎麼說
const DEPTH_TITLE = { squat: '再蹲低一點', pushup: '再下去一點', lunge: '後膝再低一點' };
const DEPTH_SHORT = { squat: '想像往後坐到椅子上，坐到大腿和地面平行', pushup: '胸口再靠近地面一點，身體保持一直線', lunge: '後膝往地面放，前後膝蓋都彎到約 90°' };

const isNum = v => typeof v === 'number' && Number.isFinite(v);

// s：這組的總結（session.js 的 summarize）；series：每一下的數字（rep-series.js）
// best、sets：今天這個動作做得最多的一組、做了幾組（sets.js 的 lastBest）；「下次做幾下」照最多的那一組算，和智慧課表一樣。沒給就照這一組
// fatigue：疲勞分析的結果；呼叫的人有每一下的資料時自己算好給（fatigue.js 的 fatigueSeries，面對手機做的也比得到，12/27），沒給就照 series
// 回傳 null（不是計次、計時的動作）或給教練看的數字
export function coachFacts(s, series, { best = s, sets = 1, fatigue = fatigueOf(series) } = {}) {
    if (!s || !isWorkout(s.workout) || !WORKOUTS[s.workout].kind) return null;
    const w = WORKOUTS[s.workout], learned = savedLearned(s);     // 後來就改過來的（learned.js）
    const errors = Object.entries(s.errors && typeof s.errors === 'object' ? s.errors : {})
        .filter(([id, n]) => errorRule(s.workout, id) && Number.isInteger(n) && n > 0)
        .map(([id, n]) => ({ id, name: errorShort(id), count: n, ...(learned.includes(id) ? { learned: true } : {}) }))
        .sort((a, b) => b.count - a.count);
    const f = { workout: s.workout, name: w.name, kind: w.kind, count: s.count, clean: s.clean, errors };
    // 測驗（12/24，strict.js）：下次再考一次，合格的多一點；不是「下次做 28 下」
    const test = savedStrict(s);
    f.next = test ? { goal: nextValid(test.valid), now: test.valid, sets: 1, effort: null } : { goal: nextTime(best), now: amountOf(best), sets, effort: savedEffort(best) };
    if (test) f.test = test;
    if (w.kind === 'hold') {
        // front：面對手機、只計時的那幾次（12/23），沒判斷姿勢
        Object.assign(f, { best: s.best, total: s.total, front: frontCount(s) });
    } else {
        Object.assign(f, { good: s.good, close: s.close, shallow: s.shallow, lowest: s.best, average: s.average, tempo: s.tempo, similarity: isNum(s.similarity) ? s.similarity : null });
        // 正面也數（12/14）：正面數的那幾下只數次數，沒有深度、沒判斷錯誤；全部是正面數的沒有最低、平均的角度
        f.front = frontCount(s);
        if (missesCount(s)) f.missed = missesCount(s);      // 太淺、沒有算的（12/27）：次數裡沒有，不說的話會變成「每一下都到位」
        if (learned.includes('depth')) f.lowNow = true;     // 前面不夠低、後來就夠低了（12/24）
        // 下去、停、上來各幾秒（12/24，phases.js）；下去太快、像掉下去的是第幾下。看不出來、沒有的就不寫
        if (savedPhases(s)) f.phases = s.phases;
        const fast = series && Array.isArray(series.reps) ? series.reps.filter(r => r.fast).map(r => r.n) : [];
        if (fast.length) f.fast = fast;
        // 弓箭步左右比一比（12/24，sides.js）
        if (savedSides(s)) f.sides = { ...s.sides, ...compareSides(s.sides) };
        if (kneesCount(s)) f.knees = kneesCount(s);     // 裡面看了膝蓋有沒有內夾的（12/24，深蹲正對手機；有才寫）
        if (!isNum(f.lowest)) f.lowest = null;
        if (!isNum(f.average)) f.average = null;
    }
    f.fatigue = fatigue && fatigue.enough && fatigue.signs.length ? fatigue.signs.map(x => x.text) : null;
    const fluency = fluencyOf(series);
    f.rhythm = fluency && fluency.rhythm ? (fluency.rhythm.steady ? 'steady' : 'uneven') : null;
    f.stalls = fluency && fluency.stalls && fluency.stalls.list.length ? fluency.stalls.list : null;
    const st = stabilityOf(series, s.workout);
    f.stability = st ? (st.kind === 'hold'
        ? { hipSway: st.sway, front: st.front, back: st.back }
        : { sway: st.average, front: st.front ? st.front.sway : null, back: st.back ? st.back.sway : null }) : null;
    return f;
}

// 哪幾下有這種錯（成績單用）：「第 7、8 下」；每一下都有寫「每一下」；太多下（或看不到是哪幾下，例如以前的紀錄）寫「10 下裡有 7 下」
function which(f, items, id, n) {
    const unit = f.kind === 'hold' ? ' 次' : ' 下';
    const ns = items.map((r, i) => (Array.isArray(r.errors) && r.errors.includes(id) ? (Number.isInteger(r.n) ? r.n : i + 1) : 0)).filter(Boolean);
    if (f.count > 1 && n >= f.count) return f.kind === 'hold' ? '每一次' : '每一下';
    return ns.length === n && n <= LIST_MAX ? '第 ' + ns.join('、') + unit : f.count + unit + '裡有 ' + n + unit;
}

const depthPoint = (f, total) => (f.lowNow ? {
    id: 'depth', learned: true, title: '第一下就做到位',
    why: total + ' 下裡有 ' + (total - f.good) + ' 下還沒到位，後面就做到了。下次從第一下就這麼低。',
    line: '到位 ' + f.good + '／' + total + ' 下，後面就做到了：下次從第一下就這麼低。'
} : {
    id: 'depth', title: DEPTH_TITLE[f.workout],
    why: [f.good < total ? total + ' 下裡有 ' + (total - f.good) + ' 下還沒到位' : '', f.missed ? '有 ' + f.missed + ' 下太淺，沒有算' : ''].filter(Boolean).join('，另外') + '。' + DEPTH_SHORT[f.workout] + '。',
    line: '到位 ' + f.good + '／' + total + ' 下' + (f.missed ? '，另外有 ' + f.missed + ' 下太淺，沒有算' : '') + '：' + DEPTH_CUE[f.workout] + '。'
});

// 要改的地方，最要緊的在前面；每一點 { id, learned（後來就改過來了）, title（成績單的大字）, why（成績單大字下面那一句）, line（教練建議的句子） }
//   id：錯誤的代號，或 depth 沒到位、fast 下去太快、side 一邊比較淺、turn 側身、tired、rhythm、stall；挑練習用（drills.js）
// items：每一下（成績單要寫是第幾下；沒有就只寫幾下）
function points(f, items = []) {
    const out = [];
    const often = (e, seen) => e.count >= COACH.ERROR_REPS || (seen && e.count / seen >= COACH.ERROR_SHARE);
    // 有判斷姿勢的下數：正面數的那幾下（12/14）沒有深度、沒判斷錯誤，不算在比例的分母裡
    const total = Math.max(0, (f.count || 0) - (f.front || 0));
    //   太淺、沒有算的也是沒到位
    const low = f.kind === 'reps' && total && f.good / (total + (f.missed || 0)) < COACH.GOOD_SHARE && DEPTH_CUE[f.workout];
    // 1. 最常出現的錯誤：用畫面上的紅字（例如「上身太前傾，胸口挺起來」）
    //   比例的分母：膝蓋內夾是面對手機、看了膝蓋的那幾下，其他的錯是側面看得到姿勢的那幾下
    //   後來就改過來的（12/24）放到最後面說：先說還沒改好的
    const top = f.errors.find(e => !e.learned), rule = top && errorRule(f.workout, top.id), seen = rule && rule.front ? f.knees : total;
    if (top && often(top, seen)) {
        out.push({
            id: top.id, title: rule.speech,
            why: which(f, items, top.id, top.count) + '：' + rule.text + '。',
            line: '「' + top.name + '」出現 ' + top.count + (f.kind === 'hold' ? ' 次' : ' 下') + '：' + rule.text + '。'
        });
    }
    // 棒式只計時的佔一半以上：和下面計次的同一個意思
    if (f.kind === 'hold' && f.front && f.front / f.count >= COACH.FRONT_SHARE) {
        out.push({
            id: 'turn', title: '側身對著手機',
            why: '有 ' + f.front + ' 次只計時。側身拍，才看得到腰有沒有塌、屁股有沒有太高。',
            line: '有 ' + f.front + ' 次看不到姿勢：側身對著手機，才能判斷腰有沒有塌、屁股有沒有太高。'
        });
    }
    if (f.kind === 'reps') {
        // 只數次數的佔一半以上：最要緊的是側身，網站才看得到姿勢
        if (f.knees && f.front / f.count >= COACH.FRONT_SHARE) {
            // 正對手機看了膝蓋（12/24）：先說看到什麼，再說換個方向還看得到什麼
            const fine = !f.errors.some(e => (errorRule(f.workout, e.id) || {}).front);
            out.push({
                id: 'turn', title: '下一組側身做',
                why: (fine ? '膝蓋都沒有往內夾。' : '') + '側身、手腳都拍到，才看得到蹲多深、上身有沒有太前傾。',
                line: (fine ? '面對手機做的膝蓋都沒有往內夾；' : '') + '下一組側身對著手機，才看得到蹲多深、上身有沒有太前傾。'
            });
        } else if (f.front && f.front / f.count >= COACH.FRONT_SHARE) {
            out.push({
                id: 'turn', title: '側身對著手機',
                why: '有 ' + f.front + ' 下只數得出次數。側身、手腳都拍到，才看得到' + (DEPTH_CUE[f.workout] ? '有沒有到位、' : '') + '有沒有做錯。',
                line: '有 ' + f.front + ' 下看不到姿勢：側身對著手機、手腳都拍到，才能判斷' + (DEPTH_CUE[f.workout] ? '有沒有到位、' : '') + '有沒有錯誤。'
            });
        }
        // 2. 到位的不到六成（後來就夠低了的放到最後面說）
        if (low && !f.lowNow) out.push(depthPoint(f, total));
        // 下去太快、像掉下去（12/24）：和錯誤同一套門檻（2 下以上、三成以上），但是不算錯誤
        if (f.fast && f.fast.length >= COACH.ERROR_REPS && total && f.fast.length / total >= COACH.ERROR_SHARE) {
            out.push({ id: FAST.id, title: FAST.speech, why: repList(f.fast) + '下去太快，像掉下去一樣。下去數 1、2，再起來。', line: repList(f.fast) + '下去太快，像掉下去一樣：下去數 1、2，再起來。' });
        }
        // 弓箭步一邊比較淺（12/24）
        if (f.sides && f.sides.shallow) {
            const [low, deep] = f.sides.shallow === 'LEFT' ? ['左腳', '右腳'] : ['右腳', '左腳'];
            out.push({ id: 'side', title: low + '在前時，再低一點', why: low + '在前只蹲到' + deep + '的 ' + f.sides.ratio + '%。後膝往地面放，兩邊一樣深。', line: low + '在前時蹲得比較淺，只有' + deep + '的 ' + f.sides.ratio + '%：後膝往地面放，兩邊一樣深。' });
        }
        // 3. 疲勞分析看到的跡象
        if (f.fatigue) out.push({ id: 'tired', title: '下一組前多休息', why: '後段' + f.fatigue.join('、') + '，可能累了。', line: '後段' + f.fatigue.join('、') + '，可能累了：下一組前多休息一下，或少做幾下。' });
        // 4. 節奏忽快忽慢
        if (f.rhythm === 'uneven') out.push({ id: 'rhythm', title: '每一下一樣快', why: '這組忽快忽慢。下去數 1、2，起來數 1、2。', line: '節奏忽快忽慢：試著每一下一樣快，例如下去數 1、2，起來數 1、2。' });
        // 5. 中途卡住
        if (f.stalls) out.push({ id: 'stall', title: '一口氣做完', why: repList(f.stalls) + '中途卡了一下。下去、起來都不要停在半路。', line: repList(f.stalls) + '中途卡了一下：下去、起來都一口氣做完，不要停在半路。' });
    }
    // 後來就改過來的（12/24）：還是要說，下次從第一下就注意；不用另外練（drills.js）
    if (low && f.lowNow) out.push(depthPoint(f, total));
    const done = f.errors.find(e => e.learned), was = done && errorRule(f.workout, done.id);
    if (done && often(done, was.front ? f.knees : total)) {
        const unit = f.kind === 'hold' ? '次' : '下';
        out.push({
            id: done.id, learned: true, title: '一開始就' + was.speech,
            why: which(f, items, done.id, done.count) + done.name + '，後來就改過來了。下次從第一' + unit + '就這樣做。',
            line: '「' + done.name + '」出現 ' + done.count + ' ' + unit + '，後來就改過來了：下次從第一' + unit + '就注意。'
        });
    }
    return out;
}

// 兩三句固定的建議（f：coachFacts 的結果）；一定至少一句
export function fixedAdvice(f) {
    if (!f) return [];
    const lines = points(f).map(p => p.line);
    // 做得好的地方（要改的少於兩點時補上，讓人知道哪裡可以保持）
    if (lines.length < 2) lines.push(praise(f));
    return lines.slice(0, COACH.MAX_LINES);
}

// 成績單「下次先改這一件事」（12/22）：只挑最要緊的一點，人一次記得住一件事
//   和上面的教練建議同一個順序、同一套門檻；都沒有要改的，再看有沒有哪一下沒到位（教練建議要超過四成沒到位才說），全部都好就給一個小目標
// f：coachFacts 的結果；items：每一下（沒有就不寫是第幾下）。回傳 { kind: 'fix'（要改的）| 'next'（做得好，下次多一點）, title, why }，f 是 null 時 null
//   要改的另外有 id（points 的說明）、learned（這組後來就改過來了）
const fixOf = p => ({ kind: 'fix', title: p.title, why: p.why, id: p.id, ...(p.learned ? { learned: true } : {}) });
export function topFix(f, items = []) {
    if (!f) return null;
    const first = points(f, items)[0];
    if (first) return fixOf(first);
    if (f.kind === 'hold') return { kind: 'next', title: nextStep(f), why: nextWhy(f) || '最久撐了 ' + formatSeconds(f.best) + (f.count && f.clean === f.count ? '，每一次都沒有偵測到錯誤。' : '。') };
    const total = Math.max(0, (f.count || 0) - (f.front || 0));
    if (total && (f.good < total || f.missed) && DEPTH_CUE[f.workout]) return fixOf(depthPoint(f, total));
    const good = goodPoints(f);
    return { kind: 'next', title: nextStep(f), why: nextWhy(f) || (good.length ? '這組' + good.join('、') + '。' : '姿勢穩了再慢慢加。') };
}

// 下次做幾下、撐幾秒（sets.js 的 nextTime，和智慧課表同一個數字）：「做 11 下」「撐到 30 秒」；不用加的寫「一樣做 10 下」
//   今天做了好幾組：照最多的那一組算，寫清楚是第一組（後面幾組累了，本來就會少幾下）
function nextStep(f) {
    if (f.test) return '測驗合格 ' + f.next.goal + ' 下';
    const { goal, now, sets } = f.next, more = goal > now, first = sets > 1 ? '第一組' : '';
    return f.kind === 'hold' ? (more ? first + '撐到 ' : first + '一樣撐 ') + goal + ' 秒' : first + (more ? '做 ' : '一樣做 ') + goal + ' 下';
}
// 沒有叫人多做的原因：自己說快做到底了、已經做很多了；其他的情形是 ''
function nextWhy(f) {
    const { goal, now, effort } = f.next, hold = f.kind === 'hold';
    if (goal > now) return '';
    if (effort === 'hard') return hold ? '你說很累。留一點力氣就好，不用每次撐到沒力。' : '你說快做到底了。留 2～3 下的力氣就夠有效，不用每次做到沒力。';
    return now >= SET_RANGE[f.kind][1] ? '一組' + (hold ? '撐 ' + now + ' 秒' : ' ' + now + ' 下') + '很多了，不用再加；每一' + (hold ? '次' : '下') + '一樣好更重要。' : '';
}

// 做得好的地方（計次的動作）
function goodPoints(f) {
    const good = [];
    // 只數次數的那幾下（12/14）沒判斷姿勢：只看有判斷的，說「看得到姿勢的」
    const judged = Math.max(0, (f.count || 0) - (f.front || 0));
    const side = f.front ? '看得到姿勢的' : '';
    if (judged && f.good === judged && !f.missed) good.push(side + '每一下都到位');
    if (judged && f.clean === judged) good.push(side ? side + '都沒有偵測到錯誤' : '沒有偵測到錯誤');
    if (f.rhythm === 'steady') good.push('節奏穩');
    if (isNum(f.similarity) && f.similarity >= 90) good.push('和示範動作很像（相似 ' + f.similarity + '%）');
    return good;
}

function praise(f) {
    if (f.kind === 'hold') {
        return (f.count && f.clean === f.count ? '做得好：每一次都沒有偵測到錯誤。' : '') + '最久撐了 ' + formatSeconds(f.best) + '，下次' + nextStep(f) + '。';
    }
    const good = goodPoints(f);
    return (good.length ? '做得好：' + good.join('、') + '。' : '') + '下次' + nextStep(f) + '。';
}
