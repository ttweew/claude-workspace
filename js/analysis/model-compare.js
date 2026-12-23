// 兩個模型對照（11/21，讓使用者自己選模型的第 4 步）：同一段影片的同一批畫面，兩個模型各算一次
// （js/data/replay-core.js 的 analyzeRecording 結果，和重播分析同一套），比次數、每一下最低角度、錯誤、每個關節的角度差多少
// 不碰畫面，node 直接測（tests/model-compare.test.mjs）；畫面在 js/pages/compare.js
//
// 為什麼要對照：YOLO 對被身體擋住的那一側也很有把握（11/21 側拍伏地挺身：YOLO 約 0.9、MediaPipe 約 0.6），
// 兩個模型的角度可能差 10° 以上；同一段影片並排看，才知道差在哪、門檻要不要分模型訂（第 5 階段的校正）

import { ANGLE_KEYS } from '../data/replay-core.js';

// 每個動作主要看哪些關節（計次、判斷錯誤用到的），左右各一；自由模式看全部
export const MAIN_JOINTS = {
    squat: ['KNEE', 'HIP'],
    lunge: ['KNEE', 'HIP'],
    pushup: ['ELBOW', 'HIP'],
    plank: ['HIP', 'KNEE'],
    free: ['KNEE', 'HIP', 'ELBOW']
};
export function jointsFor(workoutId) {
    const parts = Object.prototype.hasOwnProperty.call(MAIN_JOINTS, workoutId) ? MAIN_JOINTS[workoutId] : MAIN_JOINTS.free;
    return parts.flatMap(p => ['LEFT_' + p, 'RIGHT_' + p]);
}

// 由小到大排好的數字的第 q 分位（0～1）
function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const i = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
    return sorted[i];
}
const round1 = v => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

// 一個關節的角度差（A − B）：兩個模型這一格都有人、這個角度都算得出來才比
// 回傳 { key, frames（比了幾格）, mean（平均差，正的是 A 比較大）, meanAbs（平均絕對差）, p90（9 成的格子差在幾度以內）, max }
// 數字取到小數 1 位；一格都沒得比時 frames 是 0、其他是 null
export function angleDiff(a, b, key) {
    const j = ANGLE_KEYS.indexOf(key);
    if (j < 0 || !a || !b) return { key, frames: 0, mean: null, meanAbs: null, p90: null, max: null };
    const A = ANGLE_KEYS.length;
    const n = Math.min(a.n, b.n);
    const diffs = [];
    for (let i = 0; i < n; i++) {
        if (!a.present[i] || !b.present[i]) continue;
        const x = a.angles[i * A + j], y = b.angles[i * A + j];
        if (Number.isFinite(x) && Number.isFinite(y)) diffs.push(x - y);
    }
    if (!diffs.length) return { key, frames: 0, mean: null, meanAbs: null, p90: null, max: null };
    const abs = diffs.map(Math.abs).sort((p, q) => p - q);
    return {
        key,
        frames: diffs.length,
        mean: round1(diffs.reduce((s, v) => s + v, 0) / diffs.length),
        meanAbs: round1(abs.reduce((s, v) => s + v, 0) / abs.length),
        p90: round1(quantile(abs, 0.9)),
        max: round1(abs[abs.length - 1])
    };
}

// 一個模型的結果整理成一張卡片要的數字
// 回傳 { frames, seen（偵測到人的格子 %）, reps（幾下；棒式是撐了幾次）, mins（每一下最低角度）, seconds（棒式每次撐幾秒）,
//        fronts（每一下是不是正面數的，12/14 正面也數：沒有角度）, errors（每種錯誤幾下，{ lean: 2 }） }
export function resultSummary(r) {
    const n = r ? r.n : 0;
    let present = 0;
    for (let i = 0; i < n; i++) if (r.present[i]) present++;
    const items = r && Array.isArray(r.reps) ? r.reps : [];
    const errors = {};
    for (const item of items) {
        for (const id of Array.isArray(item.errors) ? item.errors : []) {
            if (typeof id !== 'string') continue;
            errors[id] = (Object.prototype.hasOwnProperty.call(errors, id) ? errors[id] : 0) + 1;
        }
    }
    return {
        frames: n,
        seen: n ? Math.round(present / n * 100) : 0,
        reps: items.length,
        mins: items.map(item => (Number.isFinite(item.min) ? Math.round(item.min) : null)),
        seconds: items.map(item => (Number.isFinite(item.seconds) ? Math.floor(item.seconds) : null)),
        fronts: items.map(item => item.front === true),
        errors
    };
}

// 兩個模型數到的每一下照時間配對（12/5）：同一段影片的同一下，兩個模型算出來的時間會重疊（開始、結束差零點幾秒）
//   以前照順序配對（第 1 下對第 1 下）：一個模型中間漏數一下，後面每一下都會對錯
// 重疊比例 = 重疊的秒數 ÷ 短的那一下的秒數；不到 OVERLAP_MIN 不算同一下。
//   為什麼是 0.5：同一下兩個模型幾乎整段重疊（合成資料完全一樣）；不同的兩下頂多碰到邊（上一下站直了，下一下才開始），
//   兩個模型的邊界差零點幾秒時，碰到的那一點除以一下 1～2 秒，遠低於一半
export const OVERLAP_MIN = 0.5;

// 一下（或棒式的一次）的時間 [開始, 結束]（秒）；不是數字、結束比開始早的（壞掉的資料）回傳 null
function span(rep) {
    const s = rep ? Number(rep.start) : NaN, e = rep ? Number(rep.end) : NaN;
    return Number.isFinite(s) && Number.isFinite(e) && e >= s ? [s, e] : null;
}

// 兩下的重疊比例（0～1）；一瞬間的一下（開始就是結束）落在另一下裡面算 1
export function overlapRatio(x, y) {
    const p = span(x), q = span(y);
    if (!p || !q) return 0;
    const inter = Math.min(p[1], q[1]) - Math.max(p[0], q[0]);
    const shorter = Math.min(p[1] - p[0], q[1] - q[0]);
    if (shorter <= 0) return inter >= 0 ? 1 : 0;
    return Math.max(0, inter) / shorter;
}

// a、b：兩個模型的 reps（analyzeRecording 的，計次是每一下、棒式是每一次，照時間順序記），每一個有 start、end（秒）
// 回傳照時間排好的列：[{ a: A 的第幾個（從 0 算）或 null, b: 同上, t: 這一下開始的時間（秒，兩邊早的那個；壞掉的資料是 null） }]
//   兩邊都有是同一下；只有一邊是另一個模型沒數到（或這個模型多數了一下）
// 配法：找一種不交叉的配法（A 的第 3 下配了 B 的第 3 下，A 的第 4 下就不能配 B 的第 2 下），讓配到的每一對重疊比例加起來最大；
//   動態規劃，和比對兩段文字找共同部分同一個做法。一段影片幾十下，算一次不到 1 毫秒
export function matchReps(a, b) {
    const A = Array.isArray(a) ? a : [], B = Array.isArray(b) ? b : [];
    const n = A.length, m = B.length;
    const ratio = (i, j) => {
        const r = overlapRatio(A[i], B[j]);
        return r >= OVERLAP_MIN ? r : -1;
    };
    // best[i][j]：A 的前 i 個、B 的前 j 個，配到的重疊比例加起來最多是多少
    const best = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
    for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= m; j++) {
            const r = ratio(i - 1, j - 1);
            best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], r > 0 ? best[i - 1][j - 1] + r : 0);
        }
    }
    // 從最後往回走：能配就配，不然看是哪一邊自己一列
    const rows = [];
    let i = n, j = m;
    while (i > 0 || j > 0) {
        const r = i > 0 && j > 0 ? ratio(i - 1, j - 1) : -1;
        if (r > 0 && best[i][j] === best[i - 1][j - 1] + r) {
            rows.push({ a: --i, b: --j });
        } else if (i > 0 && (j === 0 || best[i][j] === best[i - 1][j])) {
            rows.push({ a: --i, b: null });
        } else {
            rows.push({ a: null, b: --j });
        }
    }
    rows.reverse();
    const startOf = (list, k) => (k === null ? Infinity : (span(list[k]) || [Infinity])[0]);
    for (const row of rows) {
        const t = Math.min(startOf(A, row.a), startOf(B, row.b));
        row.t = Number.isFinite(t) ? t : null;
    }
    // 兩個配好的列中間、只有一邊的那幾列，往回走時 A 的、B 的先後是隨便的：這幾列照時間排（時間壞掉的排最後）。
    //   配好的列不動：整張一起照時間排的話，一個模型某一下特別長時，可能把同一個模型的前後順序排反
    const byTime = (x, y) => (x.t === null) - (y.t === null) || (x.t ?? 0) - (y.t ?? 0);
    const out = [];
    let run = [];
    const flush = () => {
        out.push(...run.sort(byTime));
        run = [];
    };
    for (const row of rows) {
        if (row.a !== null && row.b !== null) {
            flush();
            out.push(row);
        } else {
            run.push(row);
        }
    }
    flush();
    return out;
}

// 配好的列換成一個模型每一列的那一下（沒數到是 null），給 errorCounts 用；key 是 'a' 或 'b'
export function repsInRows(rows, reps, key) {
    const list = Array.isArray(reps) ? reps : [];
    return (Array.isArray(rows) ? rows : []).map(row => {
        const k = row ? row[key] : null;
        return Number.isInteger(k) && k >= 0 && k < list.length ? list[k] : null;
    });
}

// 兩個模型的結果並排：{ a, b（resultSummary）, joints（主要關節的角度差）, sameReps（次數一樣）,
//   pairs（每一下照時間配對，matchReps 的列再加上 diff：最低角度差 A − B，兩邊都有、都算得出來才有，不然是 null） }
export function compareResults(a, b, workoutId) {
    const sa = resultSummary(a), sb = resultSummary(b);
    const pairs = matchReps(a && a.reps, b && b.reps).map(row => {
        const x = row.a === null ? null : sa.mins[row.a], y = row.b === null ? null : sb.mins[row.b];
        return { ...row, diff: x !== null && y !== null ? x - y : null };
    });
    return {
        a: sa,
        b: sb,
        joints: jointsFor(workoutId).map(key => angleDiff(a, b, key)),
        sameReps: sa.reps === sb.reps,
        pairs
    };
}

// 角度的中文（左膝、右肘…）：ANGLES 的第二欄；不認得的原樣
export function jointName(key, names) {
    return names && Object.prototype.hasOwnProperty.call(names, key) ? names[key] : String(key);
}

// 老師的四個指標（12/1，大跳躍第 5 彈）：一段影片的每一下由使用者標標準答案，和一個模型數到的每一下比，數四格（js/data/metrics.js 算指標）
// truths[i]：第 i 列（照時間配好的第 i 下，matchReps）的標準答案，'good'（做對）或錯誤代號（例如 'lean'）；null、其他值是還沒標，不算
// reps[i]：這個模型在第 i 列的那一下（repsInRows 換好的），沒數到是 null（不算，missing）；
//   reps[i].errors 是這個模型這一下報的錯誤（analyzeRecording 的 reps，和重播分析同一套）
//   標準答案是某種錯誤：這一下報了那種錯是抓到（tp），沒報是漏掉（fn）；標準答案是做對：報了任何錯是誤報（fp），沒報是沒事（tn）
//   （和實測報表的算法一樣，js/data/test-report.js）
// judged(id, rep)：這一下判斷得了嗎，判斷不了的不算（skipped），不是漏掉、也不是「沒有說錯」：
//   YOLO 沒有腳跟、腳尖，「腳跟離地」判斷不了；面對手機的那一下看不到上身前傾，側面的看不到膝蓋內夾（12/24，form.js 的 canSee）
// isTruth(id)：標準答案的代號在不在這個動作的清單裡（外面來的值先比對清單）
// 回傳 { counts: { tp, fn, fp, tn }, used（算了幾下）, missing（沒數到的幾下）, skipped（判斷不了的幾下） }
export function errorCounts(truths, reps, { judged = () => true, isTruth = () => true } = {}) {
    const counts = { tp: 0, fn: 0, fp: 0, tn: 0 };
    let used = 0, missing = 0, skipped = 0;
    const list = Array.isArray(truths) ? truths : [];
    const done = Array.isArray(reps) ? reps : [];
    list.forEach((truth, i) => {
        if (typeof truth !== 'string' || !isTruth(truth)) return;
        if (i >= done.length || !done[i]) {
            missing++;
            return;
        }
        if (!judged(truth, done[i])) {
            skipped++;
            return;
        }
        const errors = Array.isArray(done[i].errors) ? done[i].errors : [];
        used++;
        if (truth === 'good') {
            if (errors.length) counts.fp++;
            else counts.tn++;
        } else if (errors.includes(truth)) {
            counts.tp++;
        } else {
            counts.fn++;
        }
    });
    return { counts, used, missing, skipped };
}
