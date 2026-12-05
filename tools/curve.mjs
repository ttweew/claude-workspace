// 學習曲線（12/5）：資料越多，AI 模型越準嗎？組員問要不要「刷更多數據」給 Random Forest（佳作組有上千筆）
// 要知道的是哪一種「更多」有用：多找幾個人，還是同一群人多做幾下。兩條曲線，都拿「訓練時沒看過的人」測
// （和交叉驗證一樣，同一個人不會兩邊都有，tools/split.mjs 說的原因）：
//   照人數：訓練用 1、2、…、n−1 位（每一種組合都試、每一位輪流當測試）
//   照下數：訓練用其他全部的人，但每個人每種標記（做對、每一種錯）只用前 k 下
// 規則不用訓練：每一點的規則成績都一樣，寫在旁邊比。最後一點和交叉驗證（tools/train.mjs 的 --cv）是同一件事、數字一樣
// 訓練 AI 模型用（tools/），網站不用；tools/train.mjs --curve、tools/ec3d.mjs 的報告用
import { trainModel, predictModel } from '../js/analysis/forest.js';
import { rulePrediction, score, addScores, ratio } from './evaluate.mjs';
import { WORKOUT_ORDER } from '../js/data/test-report.js';

// 從 list 取 k 個的每一種組合（照原本的順序）
export function combinations(list, k) {
    if (k === 0) return [[]];
    if (k > list.length) return [];
    const [first, ...rest] = list;
    return combinations(rest, k - 1).map(c => [first, ...c]).concat(combinations(rest, k));
}

// 一次：每個動作用 train 訓練一個模型，拿 test 測 → { ai, rules（成績加總，evaluate.mjs 的 score）}
export function trial(train, test, options = {}) {
    const ai = [], rules = [];
    for (const w of WORKOUT_ORDER) {
        const tr = train.filter(r => r.workout === w), te = test.filter(r => r.workout === w);
        if (!te.length) continue;
        // 這個動作訓練資料一下都沒有：AI 模型沒得學，那幾下不算（規則也不算，兩邊比的才是同樣的幾下）
        if (!tr.length) continue;
        const model = trainModel(w, tr, options);
        ai.push(score(te, te.map(r => predictModel(model, r.features).label)));
        rules.push(score(te, te.map(rulePrediction)));
    }
    return { ai: addScores(ai), rules: addScores(rules) };
}

const subjectsOf = rows => [...new Set(rows.map(r => r.subject))].sort();

// 照人數：k = 1 … n−1 位訓練 → [{ k, trials（試了幾次）, rows（平均每次訓練幾下）, ai, rules }]
export function bySubjects(rows, options = {}) {
    const subjects = subjectsOf(rows);
    const points = [];
    for (let k = 1; k < subjects.length; k++) {
        const ai = [], rules = [];
        let used = 0;
        for (const test of subjects) {
            const others = subjects.filter(s => s !== test);
            for (const combo of combinations(others, k)) {
                const train = rows.filter(r => combo.includes(r.subject));
                const r = trial(train, rows.filter(x => x.subject === test), options);
                ai.push(r.ai);
                rules.push(r.rules);
                used += train.length;
            }
        }
        points.push({ k, trials: ai.length, rows: Math.round(used / ai.length), ai: addScores(ai), rules: addScores(rules) });
    }
    return points;
}

// 每個人、每個動作、每種標記只留前 k 下（照資料表的順序：實測檔裡做的順序）
export function firstReps(rows, k) {
    const seen = new Map();
    return rows.filter(r => {
        const key = [r.subject, r.workout, r.condition].join('|');
        const n = seen.get(key) || 0;
        seen.set(key, n + 1);
        return n < k;
    });
}

// 照下數：訓練用其他全部的人，每種標記只用前 k 下（k 照 sizes，超過最多的那一組就停）
// → [{ k, rows（平均每次訓練幾下）, ai, rules }]
export function byReps(rows, sizes = [1, 2, 4, 8, 16, 32, 64], options = {}) {
    const subjects = subjectsOf(rows);
    const most = Math.max(0, ...[...firstReps(rows, Infinity).reduce((m, r) => {
        const key = [r.subject, r.workout, r.condition].join('|');
        return m.set(key, (m.get(key) || 0) + 1);
    }, new Map()).values()]);
    const points = [];
    for (const k of sizes) {
        const ai = [], rules = [];
        let used = 0;
        for (const test of subjects) {
            const train = firstReps(rows.filter(r => r.subject !== test), k);
            const r = trial(train, rows.filter(x => x.subject === test), options);
            ai.push(r.ai);
            rules.push(r.rules);
            used += train.length;
        }
        points.push({ k, rows: Math.round(used / subjects.length), ai: addScores(ai), rules: addScores(rules) });
        if (k >= most) break;
    }
    return points;
}

// 給人看的幾行
const pct = s => (s.n ? ratio(s.kind, s.n) : '—');
export function curveLines(rows, options = {}) {
    const subjects = subjectsOf(rows);
    if (subjects.length < 2) return ['受測者不到 2 位，畫不出學習曲線'];
    const lines = ['學習曲線（每次都拿訓練時沒看過的人測；猜對種類）', '照人數：'];
    for (const p of bySubjects(rows, options)) {
        lines.push('  訓練 ' + p.k + ' 位（每次平均 ' + p.rows + ' 下，試 ' + p.trials + ' 次）：AI 模型 ' + pct(p.ai) + '、規則 ' + pct(p.rules));
    }
    lines.push('照下數（訓練 ' + (subjects.length - 1) + ' 位，每個人每種標記只用前幾下）：');
    for (const p of byReps(rows, undefined, options)) {
        lines.push('  每種 ' + p.k + ' 下（每次平均 ' + p.rows + ' 下）：AI 模型 ' + pct(p.ai) + '、規則 ' + pct(p.rules));
    }
    return lines;
}
