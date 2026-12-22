// EC3D 的真人準確率（12/5）：tools/ec3d-export.py 轉好的 JSON → 每一段（一下）用網站的算法算一次 → 報告（Markdown）
// 用法（在專案資料夾）：
//   node tools/ec3d.mjs datasets/ec3d/ec3d.json [--out 報告.md] [--mirror]
//   --mirror：人改成面向畫面左邊（網站的判斷應該一模一樣，檢查有沒有只對一邊寫的程式）
// 報告：1. 每一段數到幾下  2. 規則（網站現在的判斷）：每個標籤判成什麼、四個指標  3. 深度（「不夠低」）
//       4. AI 模型：網站現在的（用什麼資料訓練寫在報告裡）、用 EC3D 自己訓練（每次留一位受測者當測試，tools/train.mjs 的交叉驗證）
//       5. 學習曲線（12/5，tools/curve.mjs）：多幾個人、同一群人多做幾下，AI 模型各準多少
// 受測者寫代號 E1～E4（照資料檔裡第一次出現的順序），不寫名字。資料怎麼來、結果怎麼看見 docs/ec3d.md
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { analyzeRecording } from '../js/data/replay-core.js';
import { errorCounts } from '../js/analysis/model-compare.js';
import { scores, percentText, addCounts } from '../js/data/metrics.js';
import { judgeRep, modelSource } from '../js/analysis/ai-judge.js';
import { datasetRows } from '../js/data/dataset.js';
import { errorShort } from '../js/analysis/form.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { crossValidate, cvLines } from './train.mjs';
import { curveLines } from './curve.mjs';
import { checkSequence, toRecording, LABELS, WORKOUT_OF, EXERCISES, VIEW } from './ec3d-convert.mjs';

const DEPTH_NAME = { good: '到位', close: '再低一點', shallow: '太淺' };

// 受測者的代號：照第一次出現的順序 E1、E2…
export function subjectCodes(sequences) {
    const codes = new Map();
    for (const s of sequences) if (!codes.has(s.subject)) codes.set(s.subject, 'E' + (codes.size + 1));
    return codes;
}

// 全部的段：先檢查（不對的跳過、寫原因），再一段一段算
// 回傳 { results: [{ exercise, workout, label, info（LABELS 的那一筆）, subject（代號）, rep（第幾段）, items（網站算到的每一下） }],
//        skipped: [{ index, why }] }
// codes：受測者的代號（subjectCodes 的結果）；只算一部分的段時要傳整份的，同一個人的代號才會和整份一樣（tools/ec3d-mix.mjs）
export async function analyzeAll(sequences, { mirror = false, codes = null } = {}) {
    const list = Array.isArray(sequences) ? sequences : [];
    const skipped = [], good = [];
    list.forEach((seq, index) => {
        const why = checkSequence(seq);
        if (why) skipped.push({ index, why });
        else good.push(seq);
    });
    const code = codes || subjectCodes(good);
    const results = [];
    for (const seq of good) {
        const workout = WORKOUT_OF.get(seq.exercise);
        const r = await analyzeRecording(toRecording(seq, { mirror }), VIEW.width, VIEW.height, { workout });
        results.push({
            exercise: seq.exercise, workout, label: seq.label, info: LABELS.get(seq.exercise).get(seq.label),
            subject: code.get(seq.subject) || null, rep: Number.isInteger(seq.rep) ? seq.rep : null, items: r.reps
        });
    }
    return { results, skipped };
}

// 這一段的那一下：剛好數到一下才算（0 下是沒數到、2 下以上是多數了，都不拿來比錯誤）
const only = r => (r.items.length === 1 ? r.items[0] : null);
const byExercise = (results, ex) => results.filter(r => r.exercise === ex);

// 1. 每個動作：幾段、剛好數到 1 下（1 次）、沒數到、多數
export function countRows(results) {
    return EXERCISES.map(ex => {
        const list = byExercise(results, ex);
        return { exercise: ex, n: list.length, one: list.filter(r => r.items.length === 1).length, zero: list.filter(r => !r.items.length).length, many: list.filter(r => r.items.length > 1).length };
    }).filter(r => r.n);
}

// 2a. 每個標籤：網站判成什麼（沒報錯、每一種錯各幾下；一下報了兩種錯兩種都算）、每位受測者
export function labelRows(results) {
    const rows = [];
    for (const ex of EXERCISES) {
        for (const [label, info] of LABELS.get(ex)) {
            const list = byExercise(results, ex).filter(r => r.label === label);
            if (!list.length) continue;
            const judged = list.map(only).filter(Boolean);
            const errors = new Map();
            for (const it of judged) for (const e of it.errors || []) errors.set(e, (errors.get(e) || 0) + 1);
            const subjects = [...new Set(list.map(r => r.subject))].map(s => {
                const mine = list.filter(r => r.subject === s).map(only).filter(Boolean);
                const hit = info.truth && info.truth !== 'good' ? mine.filter(it => (it.errors || []).includes(info.truth)).length
                    : mine.filter(it => !(it.errors || []).length).length;
                return { subject: s, hit, n: mine.length };
            });
            rows.push({ exercise: ex, label, info, n: list.length, judged: judged.length, clean: judged.filter(it => !(it.errors || []).length).length, errors, subjects });
        }
    }
    return rows;
}

// 2b. 四個指標（和實測報表、模型對照同一個算法：model-compare.js 的 errorCounts、metrics.js）：
// 每個動作只算對得到網站說法的標籤（truth），沒剛好數到一下的段算「沒數到」，不算進四格
export function metricRows(results) {
    return EXERCISES.map(ex => {
        const list = byExercise(results, ex).filter(r => r.info.truth);
        if (!list.length) return null;
        const c = errorCounts(list.map(r => r.info.truth), list.map(only));
        return { exercise: ex, ...c, scores: scores(c.counts) };
    }).filter(Boolean);
}

// 3. 深度：有「不夠低」標籤的動作，正確的和不夠低的，網站各判成到位、再低一點、太淺幾下
export function depthRows(results) {
    const rows = [];
    for (const ex of EXERCISES) {
        const labels = [...LABELS.get(ex)].filter(([, info]) => info.depth || info.truth === 'good');
        if (!labels.some(([, info]) => info.depth)) continue;
        for (const [label, info] of labels) {
            const judged = byExercise(results, ex).filter(r => r.label === label).map(only).filter(Boolean);
            const count = { good: 0, close: 0, shallow: 0 };
            for (const it of judged) if (Object.prototype.hasOwnProperty.call(count, it.depth)) count[it.depth]++;
            rows.push({ exercise: ex, label, info, n: judged.length, count });
        }
    }
    return rows;
}

// 4a. 網站現在的 AI 模型（js/analysis/ai-model.js；深蹲 12/15 起加了真人訓練，弓箭步、棒式只看過火柴人）：對得到網站說法的每一下，AI 和規則各猜對幾下
// 規則的說法和 AI 一樣（ai-judge.js 的 ruleJudge：報了好幾種錯時取超過門檻最多的那種）
export function shippedRows(results) {
    return EXERCISES.map(ex => {
        const list = byExercise(results, ex).filter(r => r.info.truth && only(r));
        if (!list.length) return null;
        let ai = 0, rule = 0, n = 0;
        for (const r of list) {
            const j = judgeRep(r.workout, only(r));
            if (!j) continue;
            n++;
            if (j.ai.label === r.info.truth) ai++;
            if (j.rule === r.info.truth) rule++;
        }
        return n ? { exercise: ex, n, ai, rule } : null;
    }).filter(Boolean);
}

// 4b. 用 EC3D 自己訓練：AI 模型的資料表（js/data/dataset.js 的格式，tools/train.mjs 的交叉驗證直接用）
// 只放有錯誤標籤可以學的動作（弓箭步、棒式）：深蹲只有「正確」一種對得到網站的說法，模型學不到錯誤，猜對 100% 沒有意義
export function trainingRows(results) {
    const rows = [];
    for (const r of results) {
        const it = only(r);
        if (!it || !r.info.truth || !byExercise(results, r.exercise).some(o => o.info.truth && o.info.truth !== 'good')) continue;
        const info = { subject: r.subject, workout: r.workout, condition: r.info.truth, name: r.info.name };
        rows.push(...datasetRows(info, [it], { file: ['ec3d', r.subject, r.exercise, r.label, r.rep].join('_') }));
    }
    return rows;
}

// ---------- 報告（Markdown） ----------
const name = ex => WORKOUTS[WORKOUT_OF.get(ex)].name;
const frac = (a, b) => a + '／' + b + (b ? '（' + percentText(a / b) + '）' : '');
const errorText = errors => [...errors].map(([id, k]) => errorShort(id) + ' ' + k).join('、') || '—';

export function reportLines({ results, skipped }, { mirror = false } = {}) {
    const lines = ['# EC3D 真人資料：網站的判斷準不準', ''];
    const subjects = [...new Set(results.map(r => r.subject))];
    lines.push('受測者 ' + subjects.length + ' 位（' + subjects.join('、') + '）、' + results.length + ' 段（每一段是一下或一次棒式）'
        + (mirror ? '；人面向畫面左邊（--mirror）' : '') + (skipped.length ? '；跳過 ' + skipped.length + ' 段（' + [...new Set(skipped.map(s => s.why))].join('、') + '）' : ''));
    lines.push('', '骨架是好幾台相機三角測量、濾波過的 3D 骨架，轉成側面拍的樣子（tools/ec3d-convert.mjs），比手機的 MediaPipe 穩：這裡量的是「骨架很準時，網站的規則準不準」。', '');

    lines.push('## 1. 數次數（每一段應該剛好 1 下、1 次）', '', '| 動作 | 段數 | 剛好 1 | 沒數到 | 多數 |', '|---|---|---|---|---|');
    for (const r of countRows(results)) lines.push('| ' + name(r.exercise) + ' | ' + r.n + ' | ' + frac(r.one, r.n) + ' | ' + r.zero + ' | ' + r.many + ' |');

    lines.push('', '## 2. 規則（網站現在的判斷）', '', '剛好數到 1 下的段才比。「判對」：正確的沒報錯、做錯的報了那一種錯。', '',
        '| 動作 | EC3D 的標籤 | 對到網站的 | 段數 | 沒報錯 | 報的錯 | 判對 | 每一位（判對／段數） |', '|---|---|---|---|---|---|---|---|');
    for (const r of labelRows(results)) {
        const target = r.info.truth ? (r.info.truth === 'good' ? '做對' : errorShort(r.info.truth)) : r.info.depth ? '（看深度，第 3 節）' : '沒有這條規則';
        const hit = r.info.truth ? frac(r.subjects.reduce((s, x) => s + x.hit, 0), r.judged) : '—';
        const each = r.info.truth ? r.subjects.map(s => s.subject + ' ' + s.hit + '／' + s.n).join('、') : '—';
        lines.push('| ' + name(r.exercise) + ' | ' + r.label + ' ' + r.info.name + ' | ' + target + ' | ' + r.n + ' | ' + r.clean + ' | ' + errorText(r.errors) + ' | ' + hit + ' | ' + each + ' |');
    }
    const why = labelRows(results).filter(r => r.info.why);
    if (why.length) lines.push('', ...why.map(r => '- ' + name(r.exercise) + ' ' + r.label + '（' + r.info.name + '）：' + r.info.why));

    lines.push('', '### 四個指標（和實測報表同一個算法）', '', '| 動作 | 抓到 | 漏掉 | 誤報 | 沒事 | 沒數到 | 精確率 | 召回率 | 準確率 | F1 |', '|---|---|---|---|---|---|---|---|---|---|');
    const metrics = metricRows(results);
    let total = { tp: 0, fn: 0, fp: 0, tn: 0 };
    for (const m of metrics) {
        total = addCounts(total, m.counts);
        const s = m.scores, c = m.counts;
        lines.push('| ' + name(m.exercise) + ' | ' + c.tp + ' | ' + c.fn + ' | ' + c.fp + ' | ' + c.tn + ' | ' + m.missing + ' | ' + percentText(s.precision) + ' | ' + percentText(s.recall) + ' | ' + percentText(s.accuracy) + ' | ' + percentText(s.f1) + ' |');
    }
    const t = scores(total);
    lines.push('| 全部 | ' + total.tp + ' | ' + total.fn + ' | ' + total.fp + ' | ' + total.tn + ' | ' + metrics.reduce((s, m) => s + m.missing, 0) + ' | ' + percentText(t.precision) + ' | ' + percentText(t.recall) + ' | ' + percentText(t.accuracy) + ' | ' + percentText(t.f1) + ' |');

    lines.push('', '## 3. 深度（EC3D 的「不夠低」）', '', '| 動作 | EC3D 的標籤 | 段數 | 到位 | 再低一點 | 太淺 |', '|---|---|---|---|---|---|');
    for (const r of depthRows(results)) lines.push('| ' + name(r.exercise) + ' | ' + r.label + ' ' + r.info.name + ' | ' + r.n + ' | ' + r.count.good + ' | ' + r.count.close + ' | ' + r.count.shallow + ' |');

    lines.push('', '## 4. AI 模型', '', '### 網站現在的模型', '', ...shippedRows(results).map(r => '- ' + name(r.exercise) + '：' + modelSource(WORKOUT_OF.get(r.exercise)).replace(/^示範：/, '') + '。'), '', '| 動作 | 下數 | AI 模型猜對 | 規則猜對 |', '|---|---|---|---|');
    for (const r of shippedRows(results)) lines.push('| ' + name(r.exercise) + ' | ' + r.n + ' | ' + frac(r.ai, r.n) + ' | ' + frac(r.rule, r.n) + ' |');
    const rows = trainingRows(results);
    lines.push('', '### 用 EC3D 自己訓練（每次留一位受測者當測試）', '');
    if (new Set(rows.map(r => r.subject)).size >= 2) lines.push('```', ...cvLines(crossValidate(rows)), '```');
    else lines.push('受測者不到 2 位，不能交叉驗證');
    lines.push('', '## 5. 資料越多越準嗎（學習曲線）', '', '弓箭步、棒式（同第 4 節）。「照人數」最後一行、「照下數」最後一行，就是上面的交叉驗證。', '',
        '```', ...curveLines(rows), '```');
    return lines;
}

async function main(args) {
    let out = null, mirror = false;
    const paths = [];
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out') out = args[++i];
        else if (args[i] === '--mirror') mirror = true;
        else paths.push(args[i]);
    }
    if (paths.length !== 1 || out === undefined) {
        console.error('用法：node tools/ec3d.mjs datasets/ec3d/ec3d.json [--out 報告.md] [--mirror]（JSON 用 tools/ec3d-export.py 轉，見 docs/ec3d.md）');
        process.exitCode = 1;
        return;
    }
    let data;
    try {
        data = JSON.parse(await readFile(paths[0], 'utf8'));
    } catch (err) {
        console.error('讀不到 ' + paths[0] + '：' + (err instanceof SyntaxError ? '不是 JSON' : err.message));
        process.exitCode = 1;
        return;
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.sequences)) {
        console.error('不是 tools/ec3d-export.py 轉的檔案（沒有 sequences）');
        process.exitCode = 1;
        return;
    }
    const text = reportLines(await analyzeAll(data.sequences, { mirror }), { mirror }).join('\n') + '\n';
    if (out) {
        await writeFile(out, text);
        console.log('報告存到 ' + out);
    } else {
        process.stdout.write(text);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
