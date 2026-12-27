// 疲勞分析（10/28）：同一組的前段和後段比，看有沒有變慢、變淺、錯誤變多、和示範動作的相似度下降
// 計畫書研究目標 4（動作品質變化、疲勞預警）：做完的總結寫一句＋前後段的表格，運動中出現跡象時提醒一次
// 每一下的數字用 rep-series.js（和每一下的圖表、表格同一套：角度四捨五入、秒數到小數第 1 位），
// 前段＝前三分之一、後段＝後三分之一（中間的不算，差別比較清楚），兩段的平均也照畫面的位數四捨五入，
// 門檻用四捨五入後的數字比：畫面上寫「2.0 → 3.0 秒」就是剛好 1.5 倍，算變慢
//
// 門檻怎麼訂的（10/20 實測，正常做的 7 組，每組 10～13 下，一組一兩分鐘、還不會累）：
//   後段和前段自然的差別最多：每下秒數 1.30 倍（A 弓箭步）、最低角度大 9.6°（B 弓箭步）、相似度掉 8 分（A 弓箭步）
//   門檻取自然差別的 1.5 倍（留一半的餘裕，正常做的不會被說成累了）；人多了再調
//
// 12/27 用真人的 191 組再對一次（MM-Fit，每一組約 10 下，docs/fatigue.md）：
//   正常做的（第 1 組、不太會累的深蹲）沒有被說累；漏掉的是「每一下沒有變慢，但是隔越來越久才做下一下」的人 → 加看隔多久（every）
//   面對手機數的沒有角度，以前整組都不比 → 改看屁股（伏地挺身看肩膀）往下多少（down）：同一組、同一個位置，前後比得出來
//   做得更深時，變慢是應該的，不算累（deeper）
import { hasKnees } from './front-count.js';
import { errorNames, repSeries } from './rep-series.js';
import { WORKOUTS, isWorkout } from './workouts.js';
import { repSeconds } from './reps.js';
import { PAUSE_REP } from './session.js';
import { repList, LIST_MAX } from './fluency.js';

export const FATIGUE = {
    MIN_REPS: 6,       // 前段、後段各至少 2 下：10/20 只做 5 下的組前後各 1 下，秒數差 0.49～1.57 倍，太亂
    SLOWER: 1.5,       // 後段每下的秒數 ≥ 前段的 1.5 倍（自然最多慢 30%，× 1.5 ＝ 45%，取 50%）
    SHALLOWER: 15,     // 後段的最低角度 ≥ 前段 + 15°（自然最多 9.6°，× 1.5 ≈ 15°）
    LESS: 0.8,         // 面對手機：後段往下的只剩前段的 8 成（正常做的 120 組最少剩 87%，少掉的 13% × 1.5 ≈ 20%）
    EVERY: 1.5,        // 隔多久做一下（這一下開始到下一下開始）≥ 前段的 1.5 倍（正常做的最多 1.3 倍，多出來的 30% × 1.5 ＝ 45%，取 50%）
    SIMILARITY: 12,    // 相似度掉 ≥ 12 分（自然最多 8 分，× 1.5）
    // 錯誤本來就是偵測到做錯，後段明顯變多就寫出來：有錯誤的比例多 ≥ 50 個百分點，而且至少多 2 下（差一下不算）
    // 10/20 A 弓箭步做對的那組：前段 0 下、後段 3 下有 2 下被報膝超過腳尖，會寫「錯誤變多」（是不是真的做錯還要看影片）
    ERRORS: 0.5,
    ERRORS_MIN: 2,
    // 中途停很久（10/28 保養）：
    // 兩下之間停 30 秒以上算中途休息：休息前後分開，只比最長的一段（休息過體力會回來，前後段比的就不是同一口氣做的）
    //   10/20 實測一組裡兩下之間最長 11.9 秒（A 故意腳跟離地那組），一般的組間休息是 30 秒以上
    REST: 30,
    // 一下超過 10 秒算中途停住（蹲著或站著不動、去拿東西）：不算進前後段的每下幾秒，不然一下停 40 秒就變成「慢 900%」
    //   和總結的「每下約幾秒」同一個數字（session.js 的 PAUSE_REP）
    PAUSE_REP
};

// 中途休息：兩下之間停 REST 秒以上的地方切開（秒數壞掉的那一下不知道停多久，不切）
// 回傳 { segments: [[每一下…], …], gaps: [停了幾秒（切開的地方）] }
function splitRests(reps) {
    const segments = [[reps[0]]], gaps = [];
    for (let i = 1; i < reps.length; i++) {
        const prev = reps[i - 1], cur = reps[i];
        const gap = prev.end !== null && cur.start !== null ? cur.start - prev.end : 0;
        if (gap >= FATIGUE.REST) {
            segments.push([cur]);
            gaps.push(gap);
        } else {
            segments[segments.length - 1].push(cur);
        }
    }
    return { segments, gaps };
}

const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const isNum = v => typeof v === 'number' && Number.isFinite(v);

// 要比的每一下：有角度的和圖表同一套（rep-series.js）；面對手機數的沒有角度，down 是往下多少（腿長或手臂長的幾 %，整數）
//   judged：這一下有沒有判斷錯誤（面對手機只有深蹲看膝蓋）；scale：down 是什麼的幾 %
//   棒式、不是計次的動作、一下都沒有：null
export function fatigueSeries(workoutId, items) {
    if (!isWorkout(workoutId) || WORKOUTS[workoutId].kind !== 'reps' || !Array.isArray(items)) return null;
    const series = repSeries(workoutId, items), angled = new Map(series ? series.reps.map(r => [r.n, r]) : []);
    const reps = items.map((r, i) => angled.get(i + 1) || frontRep(workoutId, r, i + 1)).filter(Boolean);
    return reps.length ? { kind: 'reps', reps, scale: workoutId === 'pushup' ? '手臂長' : '腿長' } : null;
}
function frontRep(workoutId, r, n) {
    if (!r || r.front !== true || !isNum(r.start) || !isNum(r.end) || r.end < r.start) return null;
    const down = isNum(r.minRatio) && r.minRatio >= 0 && r.minRatio < 1 ? Math.round((1 - r.minRatio) * 100) : null;
    return { n, angle: null, down, seconds: Math.round(repSeconds(r) * 10) / 10, errors: errorNames(workoutId, r.errors), judged: hasKnees(r), similarity: null, start: r.start, end: r.end };
}

// 前段、後段各隔幾秒做一下（這一下開始到下一下開始）：取中間那個；雙數個時前段取長的、後段取短的，比較不容易說他累了
//   （後段只停久一次可能是去擦汗，不算）。有一下不知道什麼時候開始的，就不比
function pace(reps, k) {
    const gaps = reps.slice(1).map((r, i) => (isNum(r.start) && isNum(reps[i].start) ? r.start - reps[i].start : NaN));
    const middle = (list, pick) => {
        const v = [...list].sort((a, b) => a - b);
        return v.every(isNum) ? Math.round(v[pick((v.length - 1) / 2)] * 10) / 10 : 0;
    };
    const front = middle(gaps.slice(0, k), Math.ceil), back = middle(gaps.slice(-k), Math.floor);
    return front > 0 && back > 0 ? [front, back] : [null, null];
}

// 一段（前段或後段）的平均；中途停住的那一下（超過 PAUSE_REP 秒）不算進每下幾秒，記在 paused
//   angle、down：這一段每一下都有才算（一半側面、一半面對手機的不能比）
function part(reps) {
    const secs = reps.map(r => r.seconds).filter(v => v !== null && v <= FATIGUE.PAUSE_REP);
    const sims = reps.map(r => r.similarity).filter(v => v !== null);
    // 這一段最常出現的錯誤（寫「錯誤變多（上身前傾）」用）；一樣多時取先出現的
    const counts = new Map();
    for (const r of reps) for (const e of r.errors) counts.set(e, (counts.get(e) || 0) + 1);
    let top = null;
    for (const [name, c] of counts) if (!top || c > counts.get(top)) top = name;
    const all = key => (reps.every(r => isNum(r[key])) ? Math.round(mean(reps.map(r => r[key]))) : null);
    return {
        from: reps[0].n,
        to: reps[reps.length - 1].n,
        count: reps.length,
        seconds: secs.length ? Math.round(mean(secs) * 10) / 10 : null,
        angle: all('angle'),
        down: all('down'),
        errorReps: reps.filter(r => r.errors.length).length,
        judged: reps.every(r => r.judged !== false),
        topError: top,
        similarity: sims.length ? Math.round(mean(sims)) : null,
        paused: reps.filter(r => r.seconds !== null && r.seconds > FATIGUE.PAUSE_REP).map(r => ({ n: r.n, seconds: Math.floor(r.seconds) }))
    };
}

// series：fatigueSeries() 的結果（rep-series.js 的 repSeries() 也可以，只是沒有面對手機的那幾下）。回傳 null（棒式、不是計次、沒有可以比的）或
//   { enough: false, count, need, rests }：還不夠 6 下
//   { enough: true, front, back, signs: [{ key, text }], rests }：key 是 slower／every／shallower／errors／similarity
//   rests：中途休息過才有 { count（幾次）, longest（最久幾秒，無條件捨去）, from, to（比的是第幾～幾下） }，沒有是 null
// last：只看最後一段（運動中的提醒：休息過後重新算）；做完的總結看最長的一段（一樣長取後面的）
export function fatigueOf(series, { last = false } = {}) {
    if (!series || series.kind !== 'reps' || !Array.isArray(series.reps) || !series.reps.length) return null;
    const { segments, gaps } = splitRests(series.reps);
    const reps = last ? segments[segments.length - 1] : segments.reduce((a, b) => (b.length >= a.length ? b : a));
    const rests = gaps.length ? { count: gaps.length, longest: Math.floor(Math.max(...gaps)), from: reps[0].n, to: reps[reps.length - 1].n } : null;
    if (reps.length < FATIGUE.MIN_REPS) return { enough: false, count: reps.length, need: FATIGUE.MIN_REPS, rests };
    const k = Math.floor(reps.length / 3);
    const front = part(reps.slice(0, k)), back = part(reps.slice(-k));
    [front.every, back.every] = pace(reps, k);
    const signs = [], both = key => front[key] !== null && back[key] !== null;
    // 後段明顯比較深：每一下要走比較遠，變慢、隔比較久都是應該的（MM-Fit 有一個人先做兩三下淺的，後來才認真做）
    const deeper = (both('angle') && front.angle - back.angle >= FATIGUE.SHALLOWER) || (both('down') && back.down * FATIGUE.LESS >= front.down);
    // 1e-9：1.4 × 1.5 在電腦裡是 2.0999…，後段 2.1 秒要算剛好 1.5 倍
    if (!deeper && front.seconds > 0 && back.seconds !== null && back.seconds / front.seconds >= FATIGUE.SLOWER - 1e-9) {
        signs.push({ key: 'slower', text: '變慢 ' + Math.round((back.seconds / front.seconds - 1) * 100) + '%' });
    }
    if (!deeper && both('every') && back.every / front.every >= FATIGUE.EVERY - 1e-9) {
        signs.push({ key: 'every', text: '越隔越久（' + front.every + ' 秒做一下 → ' + back.every + ' 秒）' });
    }
    if (both('angle') && back.angle - front.angle >= FATIGUE.SHALLOWER) signs.push({ key: 'shallower', text: '變淺 ' + (back.angle - front.angle) + '°' });
    if (both('down') && back.down <= front.down * FATIGUE.LESS + 1e-9) signs.push({ key: 'shallower', text: '變淺 ' + Math.round((1 - back.down / front.down) * 100) + '%' });
    // 兩段都有判斷錯誤才比：先面對手機（不判斷）、後來轉成側面，不能說「錯誤變多」
    if (front.judged && back.judged && back.errorReps / back.count - front.errorReps / front.count >= FATIGUE.ERRORS - 1e-9 && back.errorReps - front.errorReps >= FATIGUE.ERRORS_MIN) {
        signs.push({ key: 'errors', text: '錯誤變多' + (back.topError ? '（' + back.topError + '）' : '') });
    }
    if (front.similarity !== null && back.similarity !== null && front.similarity - back.similarity >= FATIGUE.SIMILARITY) {
        signs.push({ key: 'similarity', text: '和示範動作的相似度掉 ' + (front.similarity - back.similarity) + ' 分' });
    }
    return { enough: true, front, back, signs, rests, scale: series.scale || '' };
}

// 總結的那一句（首頁「這次運動」）
export function fatigueLine(f) {
    if (!f) return '';
    if (!f.enough) {
        return f.rests
            ? '疲勞分析：中途休息過，最長的一段只有 ' + f.count + ' 下（第 ' + f.rests.from + '～' + f.rests.to + ' 下），要連續做 ' + f.need + ' 下以上才比前段和後段'
            : '疲勞分析：做 ' + f.need + ' 下以上才比前段和後段（這次 ' + f.count + ' 下）';
    }
    const range = p => '第 ' + p.from + '～' + p.to + ' 下';
    return f.signs.length
        ? '疲勞分析：後段（' + range(f.back) + '）比前段（' + range(f.front) + '）' + f.signs.map(s => s.text).join('、') + '，可能累了'
        : '疲勞分析：前段（' + range(f.front) + '）和後段（' + range(f.back) + '）差不多，沒有看到疲勞的跡象';
}

// 一句話下面的補充：中途休息、中途停住的那一下（沒有就是空陣列）
export function fatigueNotes(f) {
    if (!f) return [];
    const notes = [];
    if (f.rests && f.enough) {
        notes.push('中途休息了 ' + (f.rests.count > 1 ? f.rests.count + ' 次（最久 ' + f.rests.longest + ' 秒）' : f.rests.longest + ' 秒')
            + '：休息前後分開算，只比連續做的第 ' + f.rests.from + '～' + f.rests.to + ' 下');
    }
    const paused = f.enough ? [...f.front.paused, ...f.back.paused] : [];
    // 很多下都停住時只寫幾下、列前幾下（和動作流暢度一樣，fluency.js 的 repList），不寫每一下停幾秒
    if (paused.length > LIST_MAX) notes.push(paused.length + ' 下中途停住（' + repList(paused.map(p => p.n)) + '），不算進每下幾秒');
    else if (paused.length) notes.push(paused.map(p => '第 ' + p.n + ' 下').join('、') + '中途停住（' + paused.map(p => p.seconds + ' 秒').join('、') + '），不算進每下幾秒');
    return notes;
}

// 運動中的疲勞提醒：講的話要短（說話規則：運動中只講短句）
export const TIRED_WORDS = { shallower: '越來越淺了' };

// 運動中的疲勞提醒（每組最多一次）：做到第 6 下以後，每一下做完都用「如果現在結束」的前段、後段比一次，
// 和做完的總結同一套。只提醒變淺：
//   變慢不提醒：自己做的運動節奏本來就會忽快忽慢。10/20 A 正常做的弓箭步，第 6～8 下花 2.3～2.8 秒（前 3 下 1.4～1.6 秒），
//   之後又變快；做到第 7 下時前後段比是 1.7 倍，會被說「變慢了」，整組做完卻只慢 30%。變慢留給做完的總結
//   錯誤不提醒：每一下本來就會講；相似度：數字講出來聽不懂
// 中途休息（兩下之間 30 秒以上）之後重新算：休息後的那一段又越來越淺，會再提醒一次
export class FatigueWatch {
    constructor() {
        this.reset();
    }

    reset() {
        this.said = false;
        this.from = null;   // 現在這一段從第幾下開始（換了一段就可以再提醒）
    }

    // workoutId：動作代號；items：到現在做完的每一下（tracker.items）
    // 回傳要提醒的那一種（'shallower'），沒有或這組提醒過了回傳 null
    check(workoutId, items) {
        const f = fatigueOf(fatigueSeries(workoutId, items), { last: true });
        if (!f) return null;
        // 這一段從第幾下開始：休息過就是休息後的第一下
        const from = f.enough ? f.front.from : f.rests ? f.rests.from : null;
        if (from !== this.from) {
            this.from = from;
            this.said = false;
        }
        if (this.said) return null;
        const sign = f.enough ? f.signs.find(s => s.key === 'shallower') : null;
        if (!sign) return null;
        this.said = true;
        return sign.key;
    }
}
