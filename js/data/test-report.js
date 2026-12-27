// 實測報表（10/21）：一次讀很多個實測錄製檔（實測模式錄的，test_ 開頭），每一組比對「應該做的」和「網站算的」
// 正確答案來自檔案裡的實測資訊（meta.test，經過 test-mode.js 的 testInfo 比對清單）：這組做幾下（或撐幾秒）、做對還是故意做哪一種錯
// 網站算的用重播分析同一套算法（replay-core.js），和當時鏡頭畫面上的一樣；這裡只負責比對、加總，畫面在 js/pages/report.js
// 老師的四個指標（11/18：精確率、召回率、準確率、F1，js/data/metrics.js）：ruleTables 數規則的四格，MediaPipe、YOLO 錄的分開

import { WORKOUTS, isWorkout } from '../analysis/workouts.js';
import { errorShort, errorRule, canSee } from '../analysis/form.js';
import { isModelKey, familyOf, hasFeet, profileOf } from '../ai/models.js';
import { addCounts, scores, percentText } from './metrics.js';
import { MARKS } from '../analysis/score-card.js';
import { examOrder } from './exams.js';

// 一組的結果
// info：testInfo(meta)；items：analyzeRecording 的 reps（棒式是每一次撐的 { seconds, errors }）；kind：'reps' 或 'hold'
// startedAt：開始錄的時間（毫秒，同一組重錄時用最後一次）；name：檔名
// model：錄的時候用哪個 AI 模型（js/ai/models.js 的代號，例如 'lite'、'yolo-n'；檔案的 meta.model 經過 keyOfFile）；
//   不認得的（很舊的錄製檔沒寫、被改過）當作 MediaPipe（重播分析也這樣算，11/21 以前只有 MediaPipe）
// more：有的組才有的 { marks（每一下做對沒有）, score（AI 評分的平均）, seen（幾成的時間看得到腿）, shy（太淺、沒有算的，在第幾秒；reps.js 的 tried）, short（大腿平均還差幾度才平行，trial-report.js 的 shortOf）, facing（面向畫面哪一邊） }：提示有沒有用（12/24）；{ fatigue（tired-report.js 的 tiredOf） }：做到累、做對（12/27）
export function setResult(info, items, kind, startedAt = 0, name = '', model = '', more = {}) {
    const errorsOf = item => (Array.isArray(item.errors) ? item.errors : []);
    const counts = {};
    for (const item of items) for (const e of new Set(errorsOf(item))) counts[e] = (counts[e] || 0) + 1;
    const good = info.condition === 'good';
    const key = isModelKey(model) ? model : '';
    const rule = good ? null : errorRule(info.workout, info.condition);
    const row = {
        subject: info.subject, workout: info.workout, condition: info.condition, conditionName: info.name,
        kind, expected: info.amount, unit: info.unit, startedAt, name, errorCounts: counts, redo: false,
        model: key, family: familyOf(key) || 'mediapipe',
        // 這個模型判斷不了這組要做的錯誤（YOLO 沒有腳跟、腳尖：故意腳跟離地、前膝超過腳尖）：四個指標不算這組（沒有判斷，不是漏掉）
        blind: !!(rule && rule.feet) && !hasFeet(key)
    };
    // 「提示有沒有用」「手機怎麼擺」「做到累」：不是做對、故意做錯的題目，抓到、誤報都不算；各有自己的報表（trial-report.js、place-report.js、tired-report.js）
    if (info.exam) {
        const { exam, trial, coach, angle, cm } = info;
        return Object.assign(row, exam === 'trial' ? {
            exam, trial, coach, marks: more.marks || '', score: more.score ?? null, seen: more.seen ?? null, short: more.short ?? null, facing: more.facing || 0,
            // 每一下做完的時間、對還是錯：和專家看影片按的對起來（expert-report.js）
            //   沒算的（太淺）也在裡面，mark 是 null（12/27）：專家每一下都會按，少了這幾個，後面的會對錯
            reps: [...items.map((it, i) => ({ end: it.end, mark: (more.marks || '')[i] || 'f' })), ...(more.shy || []).map(end => ({ end, mark: null }))].sort((a, b) => a.end - b.end)
        } : exam === 'tired' ? { exam, fatigue: more.fatigue || null } : { exam, angle, cm },
            // countOk：做到累的沒有應該幾下，是 null
            { front: items.filter(i => i && i.front === true).length, unseen: 0, counted: items.length, countOk: info.amount ? items.length === info.amount : null, caught: null, falseAlarms: null, otherErrors: null });
    }
    if (kind === 'hold') {
        // 棒式：撐了幾秒（一組裡起身又趴下就是好幾次，加起來）；故意做錯的那種錯誤有沒有出現過；做對的有沒有出現任何錯誤
        row.counted = items.length;
        row.seconds = items.reduce((sum, h) => sum + (Number.isFinite(h.seconds) ? h.seconds : 0), 0);
        row.caught = good ? null : (counts[info.condition] ? 1 : 0);
        row.falseAlarms = good ? (items.some(h => errorsOf(h).length) ? 1 : 0) : null;
        return row;
    }
    // 計次：網站算了幾下、次數對不對；故意做錯的那幾下抓到幾下（最多算到應該做的下數）；做對的有幾下被報錯
    // front：正面數的下數（12/14 正面也數）；unseen：看不到這組要看的錯誤的下數，不算漏掉、也不算沒事（四個指標、誤報的分母都扣掉）
    //   做對的組：只數次數、什麼都沒看的那幾下；故意膝蓋內夾的組（12/24）：沒有正對手機的；其他故意做錯的組：面對手機的
    row.front = items.filter(i => i && i.front === true).length;
    row.unseen = items.filter(i => !canSee(info.workout, info.condition, i)).length;
    row.counted = items.length;
    row.countOk = items.length === info.amount;
    if (good) row.fatigue = more.fatigue || null;      // 還不累的時候會不會亂說累（tired-report.js）
    row.caught = good ? null : Math.min(info.amount, counts[info.condition] || 0);
    row.falseAlarms = good ? items.filter(i => errorsOf(i).length).length : null;
    // 故意做錯的組：除了這組要做的，還報了別的錯誤幾下（例如腳跟離地的組被報上身前傾）
    row.otherErrors = good ? null : items.filter(i => errorsOf(i).some(e => e !== info.condition)).length;
    return row;
}

// 報表的順序：受測者、動作（深蹲、弓箭步、伏地挺身、棒式）、這組（做對在前面；另外兩種考法排在後面、照做的順序）、開始錄的時間（實測報表、AI 模型的資料都照這個順序）
export const WORKOUT_ORDER = ['squat', 'lunge', 'pushup', 'plank'];
export function sortReport(rows) {
    const w = id => WORKOUT_ORDER.indexOf(id);
    return rows.sort((a, b) => a.subject.localeCompare(b.subject) || w(a.workout) - w(b.workout) || examOrder(a) - examOrder(b)
        || (a.condition === 'good' ? -1 : 0) - (b.condition === 'good' ? -1 : 0) || a.condition.localeCompare(b.condition) || a.startedAt - b.startedAt);
}

// 同一個人、同一個動作、同一組錄了好幾次（次數做錯、中途停下來重錄）：以最後一次為準（主持人卡的規則），前面的標成重錄、不算進統計
export function markRedos(rows) {
    const latest = new Map();
    for (const r of rows) {
        const key = r.subject + '|' + r.workout + '|' + r.condition;
        const best = latest.get(key);
        if (!best || r.startedAt >= best.startedAt) latest.set(key, r);
    }
    for (const r of rows) r.redo = latest.get(r.subject + '|' + r.workout + '|' + r.condition) !== r;
    return rows;
}

// 正面數的、看不到這種錯的下數（12/14、12/24）：舊的報表資料沒有，當作 0
const countOf = v => (Number.isInteger(v) && v > 0 ? v : 0);
const frontOf = r => countOf(r.front), unseenOf = r => countOf(r.unseen);
// 故意做錯的組應該抓到幾下：應該做的下數扣掉看不到這種錯的（沒判斷），但不少於抓到的
const judgedExpected = r => Math.max(r.caught, r.expected - unseenOf(r));

// 做對、故意做錯的那幾組（另外兩種考法不算進抓到、誤報、四個指標）
const basic = rows => rows.filter(r => !r.exam);

// 整體統計（不算重錄的）
//   count：計次的組，次數完全正確幾組／幾組
//   errors：每一種錯誤（故意做錯的組）抓到幾下／應該幾下；棒式是抓到幾組／幾組
//   skipped：這個模型判斷不了的組（setResult 的 blind，例如用 YOLO 錄的故意腳跟離地）：不算抓到、也不算漏掉，另外列出幾組
//     （12/23 以前算成「抓到 0／5」，和下面四個指標寫的「沒有算進來」對不起來）
//   falseAlarms：做對的組，被報錯的下數／網站算到的下數；棒式是被報錯的組數／組數
//   people：受測者代號
export function summarizeReport(rows) {
    const used = basic(rows).filter(r => !r.redo);
    const reps = used.filter(r => r.kind === 'reps');
    const holds = used.filter(r => r.kind === 'hold');
    const errors = {}, skipped = {};
    for (const r of used) {
        if (r.caught === null) continue;
        const key = r.workout + '|' + r.condition;
        if (r.blind) {
            (skipped[key] ||= { workout: r.workout, condition: r.condition, name: r.conditionName, sets: 0 }).sets++;
            continue;
        }
        const e = errors[key] || (errors[key] = { workout: r.workout, condition: r.condition, name: r.conditionName, kind: r.kind, caught: 0, total: 0 });
        e.caught += r.caught;
        e.total += r.kind === 'hold' ? 1 : judgedExpected(r);
    }
    const goodReps = reps.filter(r => r.condition === 'good');
    const goodHolds = holds.filter(r => r.condition === 'good');
    return {
        sets: used.length,
        redos: basic(rows).length - used.length,
        people: [...new Set(used.map(r => r.subject))].sort(),
        count: { ok: reps.filter(r => r.countOk).length, total: reps.length },
        errors: Object.values(errors),
        skipped: Object.values(skipped),
        falseAlarms: {
            reps: goodReps.reduce((s, r) => s + r.falseAlarms, 0), of: goodReps.reduce((s, r) => s + r.counted - unseenOf(r), 0),
            holds: goodHolds.reduce((s, r) => s + r.falseAlarms, 0), holdSets: goodHolds.length
        }
    };
}

// 最上面的三個大數字（12/23）：次數、做錯的、做對的，三個都是越高越好，一眼就看得出好不好；和研究成果頁的「一眼看完」同一種
// 以一下為單位（棒式的單位是一組，不加進來，寫在下面的清單）；整批都是棒式時才用組算。沒有那種組就沒有那一格
// s：summarizeReport 的結果。回傳 [{ rate：0～1, label, of：「33／40 下」 }]
export function headline(s) {
    const stat = (n, of, label, unit) => (of ? { rate: n / of, label, of: n + '／' + of + ' ' + unit } : null);
    const caught = kind => s.errors.filter(e => e.kind === kind).reduce((a, e) => [a[0] + e.caught, a[1] + e.total], [0, 0]);
    const f = s.falseAlarms;
    return [
        stat(s.count.ok, s.count.total, '次數剛好', '組'),
        stat(...caught('reps'), '做錯的，有抓到', '下') || stat(...caught('hold'), '做錯的，有抓到', '組'),
        stat(f.of - f.reps, f.of, '做對的，沒被說錯', '下') || stat(f.holdSets - f.holds, f.holdSets, '做對的，沒被說錯', '組')
    ].filter(Boolean);
}

// 老師的四個指標（11/18）：規則判斷動作錯誤的四格，每一家模型（錄的時候用 MediaPipe 還是 YOLO）各一張表，不算重錄的
//   計次的動作一下一格：故意做錯的組算應該做的下數（抓到＋漏掉），做對的組算網站算到的下數（誤報＋沒事），和上面「抓到」「誤報」同一套
//   棒式一組一格（看一組有沒有抓到、有沒有誤報）；計次的動作有兩個以上時加一列合計（棒式的單位不同，不加進去）
//   這一家判斷不了的錯誤（setResult 的 blind）不算進來，另外列出幾組
// 回傳 [{ family, lines: [{ workout, label, counts, precision, recall, accuracy, f1 }], skipped: [{ workout, condition, name, sets }] }]
export function ruleTables(rows) {
    const families = new Map();
    for (const r of basic(rows)) {
        if (r.redo) continue;
        const family = r.family === 'yolo' ? 'yolo' : 'mediapipe';
        if (!families.has(family)) families.set(family, { byWorkout: new Map(), skipped: new Map() });
        const g = families.get(family);
        if (r.blind) {
            const key = r.workout + '|' + r.condition;
            const s = g.skipped.get(key) || { workout: r.workout, condition: r.condition, name: r.conditionName, sets: 0 };
            s.sets++;
            g.skipped.set(key, s);
            continue;
        }
        const c = g.byWorkout.get(r.workout) || { tp: 0, fn: 0, fp: 0, tn: 0 };
        const good = r.condition === 'good';
        if (r.kind === 'hold') {
            if (good) { c.fp += r.falseAlarms; c.tn += 1 - r.falseAlarms; }
            else { c.tp += r.caught; c.fn += 1 - r.caught; }
        } else if (good) {
            c.fp += r.falseAlarms; c.tn += r.counted - unseenOf(r) - r.falseAlarms;
        } else {
            c.tp += r.caught; c.fn += judgedExpected(r) - r.caught;
        }
        g.byWorkout.set(r.workout, c);
    }
    return ['mediapipe', 'yolo'].filter(f => families.has(f)).map(family => {
        const g = families.get(family);
        const line = (workout, label, counts) => ({ workout, label, counts, ...scores(counts) });
        const reps = WORKOUT_ORDER.filter(w => w !== 'plank' && g.byWorkout.has(w));
        const lines = reps.map(w => line(w, WORKOUTS[w].name, g.byWorkout.get(w)));
        // 名字短一點：320 寬的手機上這一欄會換行（「合計」是上面幾個計次的動作加起來，說明在報表的「這四個指標怎麼算」）
        if (reps.length > 1) lines.push(line('total', '合計', reps.reduce((sum, w) => addCounts(sum, g.byWorkout.get(w)), {})));
        if (g.byWorkout.has('plank')) lines.push(line('plank', '棒式（以組計）', g.byWorkout.get('plank')));
        return { family, lines, skipped: [...g.skipped.values()] };
    });
}

// AI 模型、規則猜每一下（實測報表「AI 模型的資料」）：猜的標記和這組要做的比，數四格
// pairs：[{ truth：這組要做的（'good' 或錯誤代號）, guess：猜的 }]；故意做錯的那一下猜對那一種錯才算抓到（和規則的「抓到」一樣）
export function labelCounts(pairs) {
    const c = { tp: 0, fn: 0, fp: 0, tn: 0 };
    for (const { truth, guess } of pairs) {
        if (truth === 'good') {
            if (guess === 'good') c.tn++;
            else c.fp++;
        } else if (guess === truth) {
            c.tp++;
        } else {
            c.fn++;
        }
    }
    return c;
}

// 錄的時候用的 AI 模型（報表的小字、CSV）：「MediaPipe lite」「YOLO26n」；檔案沒寫的是空字串
export const modelText = key => (isModelKey(key) ? profileOf(key).label : '');
export const FAMILY_NAME = { mediapipe: 'MediaPipe', yolo: 'YOLO' };

// 比例的文字：「8／10 下（80%）」（unit 不給就沒有單位）；分母是 0 時「—」
// 幾 % 和大數字、四個指標同一種寫法（percentText，到小數一位）：以前這裡取整數，同一個比例會一邊 82.5%、一邊 83%
export function ratioText(a, b, unit = '') {
    return b ? a + '／' + b + (unit && ' ' + unit) + '（' + percentText(a / b) + '）' : '—';
}

// 每一組的錯誤明細：「上身前傾 5、腳跟離地 1」（沒有就是空字串）
export function errorText(counts) {
    return Object.entries(counts).map(([id, n]) => errorShort(id) + ' ' + n).join('、');
}

// 網站算的：「9 下」或「撐了 30 秒」（秒數無條件捨去，和畫面、總結一樣）
export function countedText(r) {
    return r.kind === 'hold' ? (r.counted ? '撐了 ' + Math.floor(r.seconds) + ' 秒' : '沒有開始計時')
        : r.counted + ' 下' + (!unseenOf(r) ? '' : (errorRule(r.workout, r.condition) || {}).front ? '（沒有正對手機的 ' + unseenOf(r) + ' 下看不到膝蓋）' : '（只數次數的 ' + unseenOf(r) + ' 下沒判斷錯誤）');
}

// 這一組的結果（一句話）
export function verdictText(r) {
    const errs = errorText(r.errorCounts);
    if (r.exam === 'place') return r.countOk ? '次數剛好' : r.counted > r.expected ? '多 ' + (r.counted - r.expected) + ' 下' : '少 ' + (r.expected - r.counted) + ' 下';
    if (r.exam === 'tired') return !r.fatigue ? '不到 6 下，比不出來' : r.fatigue.signs.length ? '說得出累：' + r.fatigue.signs.join('、') : '看不出來';
    // 提示有沒有用：做對幾下、太淺幾下…（成績單圓環的說法），後面括號是犯了哪些錯
    if (r.exam === 'trial') {
        const say = Object.entries(MARKS).map(([m, { name }]) => [name, [...r.marks].filter(x => x === m).length]).filter(([, n]) => n).map(([name, n]) => name + ' ' + n).join('、');
        // 沒數到的（太淺）也寫出來：做對的比例把它們當作沒做對（trial-report.js）
        return (say ? say + (r.counted < r.expected ? '、沒數到 ' + (r.expected - r.counted) : '') : '一下都沒數到') + (errs ? '（' + errs + '）' : '');
    }
    if (r.condition === 'good') {
        if (r.kind === 'hold') return r.falseAlarms ? '誤報：' + errs : '沒有誤報';
        return r.falseAlarms ? '誤報 ' + r.falseAlarms + ' 下（' + errs + '）' : '沒有誤報';
    }
    // 錄的模型判斷不了這種錯（YOLO 沒有腳的點）：不是沒抓到
    if (r.blind) return FAMILY_NAME[r.family] + ' 判斷不了' + (errs ? '（報了：' + errs + '）' : '');
    if (r.kind === 'hold') return r.caught ? '抓到' : '沒抓到' + (errs ? '（報了：' + errs + '）' : '');
    const others = Object.entries(r.errorCounts).filter(([id]) => id !== r.condition).map(([id, n]) => errorShort(id) + ' ' + n).join('、');
    return '抓到 ' + r.caught + '／' + r.expected + ' 下' + (others ? '（另外報了 ' + others + '）' : '');
}

// 下載用的 CSV（Excel 打得開：開頭加 BOM）；文字開頭是 = + - @ 時前面加 '（Excel 不會當成公式執行）；有逗號、引號、換行的加引號
// 開頭是 Tab、換行也加 '（10/24 安全複查：檔名是使用者給的，zip 裡的檔名可以用這些字開頭，有些試算表會跳過再當成公式）
export function reportCsv(rows) {
    const cell = v => {
        if (v === null || v === undefined) return '';
        let s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : String(v);
        if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
        return s;
    };
    // 只數次數的（12/14）：沒判斷錯誤的下數（棒式空著）
    const head = ['受測者', '動作', '這組', '應做', '單位', '網站算', '只數次數的', '次數對', '抓到', '誤報', '另外的錯誤', '錯誤明細', '重錄（不算）', '模型', '檔名', '開始錄'];
    const body = rows.map(r => [
        r.subject, isWorkout(r.workout) ? WORKOUTS[r.workout].name : r.workout, r.conditionName, r.expected, r.unit,
        r.kind === 'hold' ? Math.floor(r.seconds) : r.counted, r.kind === 'hold' ? '' : frontOf(r), r.kind === 'hold' ? '' : (r.countOk === null ? '' : r.countOk ? '對' : '不對'),
        r.blind ? '判斷不了' : r.caught, r.falseAlarms, r.otherErrors ?? '', errorText(r.errorCounts), r.redo ? '是' : '', modelText(r.model), r.name,
        r.startedAt ? new Date(r.startedAt).toLocaleString('zh-TW', { hour12: false }) : ''
    ].map(cell).join(','));
    return '﻿' + [head.join(','), ...body].join('\r\n') + '\r\n';
}
