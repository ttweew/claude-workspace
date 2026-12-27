// AI 模型（11/3）：訓練 Random Forest，和規則、DTW 比（命令列）
// 用法（在專案資料夾）：
//   node tools/train.mjs --synthetic A,B,C,D,E,F,G,H --test G,H         合成的受測者（tests/synthetic-sets.mjs，不是真人），G、H 當測試
//   node tools/train.mjs 實測檔或資料夾… --test C [--out models.json]    真人的實測檔
//   node tools/train.mjs --synthetic A,B,C,D --cv [--out models.json]    交叉驗證（11/3 保養）：每一位輪流當測試
//   node tools/train.mjs 實測檔或資料夾… --curve                         學習曲線（12/5，tools/curve.mjs）：多幾個人、多做幾下各準多少
// 每個動作一個模型：用訓練的受測者長森林，拿測試的受測者比 AI 模型、規則、DTW 各猜對幾下（tools/evaluate.mjs）
// 訓練和測試照受測者分（tools/split.mjs），混到就不訓練；--out 把每個動作的模型存成一個 JSON
// （加 --cv 時存的是用全部受測者訓練的模型：交叉驗證只是用來估準確率）
// --module js/analysis/ai-model.js（要加 --cv，11/4）：存成網站用的模型（JS 模組，重播分析、實測報表的「AI 判斷」）：
//   node tools/train.mjs --synthetic A,B,C,D,E,F,G,H --cv --module js/analysis/ai-model.js
//   真人的實測檔來了：node tools/train.mjs 實測檔資料夾 --cv --module js/analysis/ai-model.js
// --real 資料表（12/15，④；12/23 可以好幾份，用逗號分開）：另外加公開資料的真人做對的動作，和用他們的動作做出來的錯誤
//   Mendeley（CC BY 4.0）的深蹲、伏地挺身，MM-Fit（CC BY 4.0，12/23）的弓箭步、伏地挺身
//   資料表是 tools/real-mix.mjs --rows 存的（每一下量到的數字，tools/data/）；為什麼、比過的結果見 docs/real-mix.md、docs/score.md。網站現在的模型：
//   node tools/train.mjs --synthetic A,B,C,D,E,F,G,H --real tools/data/mendeley-rows.json,tools/data/mmfit-rows.json --yolo tools/data/yolo-rows.json --cv --module js/analysis/ai-model.js
// --yolo 資料表（12/23，要加 --real、--cv）：YOLO 量的同一批影片，另外訓練一組「選 YOLO 時用的」模型（模型檔的 yolo；為什麼見 docs/score.md）
//   YOLO 沒有腳跟、腳尖：火柴人的「腳跟離地」「膝超過腳尖」不學，腳的數字當作量不到
// 12/5 起資料夾裡也可以放模型對照頁「下載標好的錄製檔」（教練、示範影片一下一下標好答案的；tools/dataset.mjs 讀）
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { buildDataset, readSources, labelLines } from './dataset.mjs';
import { splitBySubject, checkSplit, splitLine } from './split.mjs';
import { rulePrediction, fitSimilarity, similarityPrediction, score, addScores, ratio, learnedLimit, SOURCES, standardLabel } from './evaluate.mjs';
import { curveLines } from './curve.mjs';
import { spanOf, spanText, sum } from './span.mjs';
import { trainModel, predictModel, featureUse, rng } from '../js/analysis/forest.js';
import { featureColumns } from '../js/analysis/features.js';
import { sideRules } from '../js/analysis/form.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { WORKOUT_ORDER } from '../js/data/test-report.js';

// addScores 12/5 搬到 evaluate.mjs（tools/curve.mjs 也用）；從這裡拿的照樣拿得到
export { addScores };

// 一個動作：用 train 訓練、拿 test 比 → { workout, model, threshold（DTW 的門檻）, train, test（幾下）, forest, rules, dtw（成績） }
export function compareOne(workout, train, test, options = {}) {
    const tr = train.filter(r => r.workout === workout), te = test.filter(r => r.workout === workout);
    const model = trainModel(workout, tr, options);
    const threshold = fitSimilarity(tr);
    const limits = sideRules(workout).map(rule => ({ id: rule.id, rule: rule.why.limit, unit: rule.why.unit, learned: learnedLimit(model, tr, rule.id) }));
    return {
        workout, model, threshold, limits, train: tr.length, test: te.length,
        forest: score(te, te.map(r => predictModel(model, r.features).label)),
        rules: score(te, te.map(rulePrediction)),
        dtw: score(te, te.map(r => similarityPrediction(r, threshold)), { kinds: false })
    };
}

// 訓練、測試都有的每個動作（照實測報表的順序）
export function compareAll(train, test, options = {}) {
    return WORKOUT_ORDER.filter(w => train.some(r => r.workout === w) && test.some(r => r.workout === w)).map(w => compareOne(w, train, test, options));
}

// AI 模型學到的門檻（和規則比）、最常看的三個數字（11/3：說得出模型為什麼和規則不一樣）
const NAMES = { lean: '上身前傾', heel: '腳跟離地', sag: '腰往下彎', pike: '屁股往上翹', knee: '前膝超過腳尖' };
export function useLine(r) {
    const names = new Map(featureColumns(r.workout).map(c => [c.key, c.name.replace(/（.*）$/, '')]));
    const n = v => Math.round(v * 10) / 10;
    return '  AI 模型學到的門檻：' + r.limits.map(l => NAMES[l.id] + ' ' + (l.learned === null ? '—' : n(l.learned) + l.unit) + '（規則 ' + n(l.rule) + l.unit + '）').join('、')
        + '；最常看：' + featureUse(r.model).slice(0, 3).map(u => names.get(u.key)).join('、');
}

// 給人看的幾行
const line = (name, s) => '  ' + name + '：猜對種類 ' + ratio(s.kind, s.n) + '；做對、做錯分對 ' + ratio(s.binary, s.n)
    + '；做對的判成做對 ' + ratio(s.good.hit, s.good.n) + '；做錯的抓到 ' + ratio(s.wrong.hit, s.wrong.n);
export function resultLines(results) {
    const lines = [];
    for (const r of results) {
        lines.push(WORKOUTS[r.workout].name + '（訓練 ' + r.train + ' 下、測試 ' + r.test + ' 下）');
        lines.push(line('AI 模型', r.forest), useLine(r), line('規則', r.rules));
        if (r.dtw.n) lines.push(line('DTW（相似度 ' + r.threshold + ' 以上算做對）', r.dtw));
    }
    lines.push('全部的動作');
    lines.push(line('AI 模型', addScores(results.map(r => r.forest))), line('規則', addScores(results.map(r => r.rules))));
    lines.push(line('DTW（棒式沒有相似度，不算）', addScores(results.map(r => r.dtw))));
    return lines;
}

// ---------- 交叉驗證（11/3 保養） ----------
// 每次留一位受測者當測試、其他人訓練，每一位都輪一次（leave-one-subject-out）
// 只用一種分法（例如 G、H 當測試）運氣成分大：剛好那兩位好分，準確率就好看。每個人都當一次測試、加起來，
// 每一下剛好被「沒看過這個人的模型」猜過一次，也看得出哪一位特別難分、學到的門檻每次差多少
// 每一次都先檢查訓練、測試有沒有混到（split.mjs）：同一個人、同一個檔案兩邊都有、有一邊是空的就停；
// 「測試的標記訓練沒有」照樣算（例如只有這位做了棒式），問題寫在那一次
const UNSEEN = '測試資料有、訓練資料沒有的標記';
export function crossValidate(rows, options = {}) {
    const subjects = [...new Set(rows.map(r => r.subject))].sort();
    if (subjects.length < 2) throw new Error('受測者要 2 位以上才能交叉驗證');
    return subjects.map(subject => {
        const { train, test } = splitBySubject(rows, [subject]);
        const problems = checkSplit(train, test);
        const mixed = problems.filter(p => !p.startsWith(UNSEEN));
        if (mixed.length) throw new Error(subject + ' 當測試時混到了：' + mixed.join('；'));
        return { subject, problems, results: compareAll(train, test, options) };
    });
}

// 每一次同一個動作的成績加起來（每一下剛好被猜過一次）、學到的門檻每一次的範圍
// → [{ workout, test（幾下）, forest, rules, dtw, limits: [{ id, rule, unit, low, high }] }]
export function foldTotals(folds) {
    return WORKOUT_ORDER.map(workout => {
        const list = folds.flatMap(f => f.results.filter(r => r.workout === workout));
        if (!list.length) return null;
        const limits = list[0].limits.map(({ id, rule, unit }) => {
            const learned = list.map(r => r.limits.find(l => l.id === id).learned).filter(v => v !== null);
            return { id, rule, unit, low: learned.length ? Math.min(...learned) : null, high: learned.length ? Math.max(...learned) : null };
        });
        return {
            workout, test: list.reduce((s, r) => s + r.test, 0), limits,
            forest: addScores(list.map(r => r.forest)), rules: addScores(list.map(r => r.rules)), dtw: addScores(list.map(r => r.dtw))
        };
    }).filter(Boolean);
}

// 給人看的幾行：每一位當測試時的正確率、每個動作加起來（含學到的門檻範圍）、全部
const pct = s => (s.n && s.kind !== null ? Math.round(s.kind / s.n * 100) + '%' : '—');
export function cvLines(folds) {
    const n = v => Math.round(v * 10) / 10;
    const lines = ['交叉驗證：每次留一位受測者當測試、其他人訓練，共 ' + folds.length + ' 次'];
    lines.push('每一位當測試時猜對種類（AI 模型／規則）：' + folds.map(f => f.subject + ' '
        + pct(addScores(f.results.map(r => r.forest))) + '／' + pct(addScores(f.results.map(r => r.rules)))).join('、'));
    for (const f of folds) for (const p of f.problems) lines.push('  ' + f.subject + ' 當測試：' + p);
    const totals = foldTotals(folds);
    for (const t of totals) {
        lines.push(WORKOUTS[t.workout].name + '（每一下都被猜過一次，共 ' + t.test + ' 下）');
        lines.push(line('AI 模型', t.forest));
        lines.push('  AI 模型學到的門檻（每一次）：' + t.limits.map(l => NAMES[l.id] + ' '
            + (l.low === null ? '—' : n(l.low) + (l.high !== l.low ? '～' + n(l.high) : '') + l.unit) + '（規則 ' + n(l.rule) + l.unit + '）').join('、'));
        lines.push(line('規則', t.rules));
        if (t.dtw.n) lines.push(line('DTW（門檻每一次用訓練資料挑）', t.dtw));
    }
    lines.push('全部的動作');
    lines.push(line('AI 模型', addScores(totals.map(t => t.forest))), line('規則', addScores(totals.map(t => t.rules))));
    lines.push(line('DTW（棒式沒有相似度，不算）', addScores(totals.map(t => t.dtw))));
    return lines;
}

// 交叉驗證裡只看真人（--real 的），猜對的比例和 95% 範圍（12/27，照人重抽，tools/span.mjs）
export function realLines(folds) {
    const real = folds.filter(f => Object.keys(SOURCES).some(k => f.subject.startsWith(k)));
    if (!real.length) return [];
    const lines = ['只看真人（' + real.length + ' 段）：猜對的比例，括號是 95% 範圍'];
    for (const workout of WORKOUT_ORDER) {
        const cell = key => {
            const rows = real.flatMap(f => f.results.filter(r => r.workout === workout).map(r => ({ source: f.subject[0], person: f.subject, ok: r[key].kind, all: r[key].n }))), c = sum(rows);
            return ratio(c.ok, c.all) + '（' + spanText(spanOf(rows)) + '）';
        };
        const n = real.filter(f => f.results.some(r => r.workout === workout)).length;
        if (n) lines.push('  ' + WORKOUTS[workout].name + '（' + n + ' 段）：AI ' + cell('forest') + '、規則 ' + cell('rules'));
    }
    return lines;
}

// 公開資料的真人（--real）：每個動作用了幾段錄影 → { 動作: { dataset: 'Mendeley、MM-Fit', subjects: [代號] } }（模型檔的 real，畫面上寫出來）
//   Mendeley 一位一段（s001）；MM-Fit 一段是一個人一整次的運動（m00），作者沒寫哪幾段是同一個人，所以說「幾段」不說「幾位」
export function realSources(realRows) {
    const out = {};
    for (const w of WORKOUT_ORDER) {
        const subjects = [...new Set(realRows.filter(r => r.workout === w).map(r => r.subject))].sort();
        const datasets = Object.keys(SOURCES).filter(k => subjects.some(s => s.startsWith(k))).map(k => SOURCES[k]);
        if (subjects.length) out[w] = { dataset: datasets.join('、'), subjects };
    }
    return out;
}

// 選 YOLO 時用的模型要學的火柴人（12/23）：要看腳的錯（form.js 標 feet 的規則）YOLO 量不到，那幾組不學；其他的把腳的數字拿掉
export function withoutFeet(rows) {
    const feet = w => sideRules(w).filter(r => r.feet).map(r => r.id);
    return rows.filter(r => !feet(r.workout).includes(r.condition))
        .map(r => ({ ...r, features: { ...r.features, ...Object.fromEntries(feet(r.workout).map(id => [id, null])) } }));
}

// 火柴人的資料表：照我們的標準標（12/28，evaluate.mjs 的 standardLabel）
//   棒式撐一次才一下、又沒有真人的資料，每一位多做 5 次：故意做錯的大小夠多，AI 學到的界線才會落在標準上（只做 1 次時 9.5°、10°，標準 16°、20°）
export async function cartoonRows(codes) {
    const { syntheticSubject } = await import('../tests/synthetic-sets.mjs');
    const sets = [codes.flatMap(c => syntheticSubject(c)), ...[2, 3, 4, 5, 6].map(seed => codes.flatMap(c => syntheticSubject(c, ['plank'], seed)))];
    const rows = (await Promise.all(sets.map(s => buildDataset(s)))).flatMap(d => d.rows).map(standardLabel).filter(Boolean);
    return [...rows, ...mixedPlanks(rows)];
}

// 棒式的每一次再各做幾份（12/28）：不是答案的那兩個數字換成隨機的，標記不變
//   為什麼：火柴人從頭到尾姿勢都一樣，「塌腰」「屁股太高」永遠一正一負，晃動也是做對的才量得到。看哪一個都能考 100 分，AI 會拿不相干的當替身：
//   重新訓練一次，塌腰 18～22° 的真人就被說成做對（EC3D，標準 16°；真人撐上去時屁股先翹再塌下去，兩個數字不會剛好一正一負）。
//   換成隨機的，只有看對數字才考得好（tests/ai-judge.test.mjs 每一種組合都考）
export const PLANK_COPIES = 3;
export function mixedPlanks(rows, copies = PLANK_COPIES, seed = 1228) {
    const random = rng(seed), between = (a, b) => Math.round((a + (b - a) * random()) * 10) / 10;
    const limit = id => sideRules('plank').find(r => r.id === id).why.limit;
    return rows.filter(r => r.workout === 'plank' && r.features.sag !== null && r.features.pike !== null).flatMap(r => Array.from({ length: copies }, () => {
        const other = r.features.sag > r.features.pike ? 'pike' : 'sag';   // 比較小的那一邊：從本來的數字，到快要超過標準
        return { ...r, features: { ...r.features, [other]: between(r.features[other], limit(other) * 0.95), holdSway: random() < 0.3 ? null : between(0, 10) } };
    }));
}

// 網站用的模型檔（JS 模組）：開頭寫怎麼產生的、交叉驗證的成績，內容是一行 JSON
export function moduleText(file, command, cvSummary) {
    const real = Object.entries(file.real || {}), yolo = Object.entries((file.yolo && file.yolo.real) || {});
    const counts = list => list.map(([w, r]) => WORKOUTS[w].name + ' ' + r.subjects.length + ' 段（' + r.dataset + '）').join('、');
    return '// AI 模型（自動產生，不要手改；js/analysis/ai-judge.js 用）：' + command + '\n'
        + (file.synthetic ? '// 用合成資料（示範動畫的火柴人，不是真人）訓練的示範模型：真人的實測檔來了要重新訓練（docs/architecture.md「AI 模型」）\n' : '')
        + (real.length ? '// 另外用公開資料（CC BY 4.0）的真人做對的例子，和用他們的動作做出來的錯誤（docs/real-mix.md、docs/score.md）：'
            + counts(real) + '\n' : '')
        + (yolo.length ? '// yolo：選 YOLO 時用的，同一批影片用 YOLO 量的數字訓練（docs/score.md）：' + counts(yolo) + '\n' : '')
        + '// 受測者：' + file.subjects.join('、') + '；交叉驗證（每一位輪流當測試）：' + cvSummary + '\n'
        + 'export default ' + JSON.stringify(file) + ';\n';
}

async function main(args) {
    let out = null, synthetic = null, testSubjects = null, cv = false, moduleOut = null, curve = false, realFile = null, yoloFile = null;
    const paths = [];
    const codes = text => String(text || '').split(',').map(c => c.trim()).filter(Boolean);
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out') out = args[++i];
        else if (args[i] === '--synthetic') synthetic = args[++i];
        else if (args[i] === '--test') testSubjects = codes(args[++i]);
        else if (args[i] === '--cv') cv = true;
        else if (args[i] === '--curve') curve = true;
        else if (args[i] === '--module') moduleOut = args[++i];
        else if (args[i] === '--real') realFile = args[++i];
        else if (args[i] === '--yolo') yoloFile = args[++i];
        else paths.push(args[i]);
    }
    if ((!paths.length && !synthetic) || (!cv && !curve && (!testSubjects || !testSubjects.length)) || (moduleOut && !cv) || realFile === undefined || yoloFile === undefined || (yoloFile && !cv)) {
        console.error('用法：node tools/train.mjs 實測檔或資料夾… --test C（或 --cv、--curve）[--out models.json]，或 node tools/train.mjs --synthetic A,B,C,D --test D（或 --cv、--curve）；--module 要和 --cv 一起用');
        process.exitCode = 1;
        return;
    }
    // 用到才載入：real-mix.mjs 會載入 ec3d.mjs，ec3d.mjs 又載入這個檔案，寫在最上面的話跑 real-mix.mjs 時會互相等
    const { readRowsTable } = realFile || yoloFile ? await import('./real-mix.mjs') : {};
    const { rows, failed, labels } = await buildDataset(await readSources(paths));
    if (synthetic) rows.push(...await cartoonRows(codes(synthetic)));
    for (const f of failed) console.log('沒有讀到 ' + f.name + '：' + f.why);
    // 公開資料的真人（--real）：深蹲、伏地挺身做對的，和用他們的動作做出來的錯誤；受測者代號是資料集的（s001），和實測的代號分得開
    // 接在後面（森林照列的順序抽樣：順序一樣，訓練出來的模型才一模一樣，tests/ai-judge.test.mjs 核對）
    const real = [];
    if (realFile) {
        for (const file of realFile.split(',')) {
            try {
                real.push(...readRowsTable(await readFile(file, 'utf8')));
            } catch (err) {
                console.log('不訓練：' + file + ' 讀不到（' + err.message + '）');
                process.exitCode = 1;
                return;
            }
        }
        rows.push(...real);
        console.log('公開資料的真人：' + Object.entries(realSources(real)).map(([w, r]) => WORKOUTS[w].name + ' ' + r.subjects.length + ' 段').join('、') + '，共 ' + real.length + ' 列（含做出來的錯誤）');
    }
    // 選 YOLO 時用的（--yolo）：火柴人（不看腳的）＋YOLO 量的真人
    let yoloRows = null, yoloReal = null;
    if (yoloFile) {
        try {
            yoloReal = readRowsTable(await readFile(yoloFile, 'utf8'));
        } catch (err) {
            console.log('不訓練：' + yoloFile + ' 讀不到（' + err.message + '）');
            process.exitCode = 1;
            return;
        }
        const used = new Set(yoloReal.map(r => r.workout));
        yoloRows = withoutFeet(rows.filter(r => !real.includes(r) && used.has(r.workout))).concat(yoloReal);
        console.log('YOLO 量的真人：' + Object.entries(realSources(yoloReal)).map(([w, r]) => WORKOUTS[w].name + ' ' + r.subjects.length + ' 段').join('、') + '，共 ' + yoloReal.length + ' 列（含做出來的錯誤）');
    }
    for (const line of labelLines(labels)) console.log(line);
    const synth = rows.filter(r => r.synthetic).length;
    if (curve) {
        if (synth) console.log('其中 ' + synth + ' 列是合成的（示範動畫的火柴人，不是真人）：只能拿來試流程');
        console.log(curveLines(rows).join('\n'));
        return;
    }
    if (cv) {
        if (synth) console.log('其中 ' + synth + ' 列是合成的（示範動畫的火柴人，不是真人）：只能拿來試流程，準確率不能當成研究結果');
        let folds;
        try {
            folds = crossValidate(rows);
            console.log([...cvLines(folds), ...realLines(folds)].join('\n'));
            if (yoloRows) {
                const mine = crossValidate(yoloRows);
                console.log(['---------- 選 YOLO 時用的模型 ----------', ...cvLines(mine), ...realLines(mine)].join('\n'));
            }
        } catch (err) {
            console.log('不訓練：' + err.message);
            process.exitCode = 1;
            return;
        }
        if (out || moduleOut) {
            const models = WORKOUT_ORDER.filter(w => rows.some(r => r.workout === w)).map(w => trainModel(w, rows));
            // subjects：實測、合成的受測者（判斷「訓練時看過」用）；公開資料的真人另外記在 real（畫面上寫出來）
            const file = { version: 1, synthetic: synth > 0, subjects: [...new Set(rows.filter(r => !real.includes(r)).map(r => r.subject))].sort(), models };
            if (real.length) file.real = realSources(real);
            if (yoloRows) {
                file.yolo = { models: WORKOUT_ORDER.filter(w => yoloReal.some(r => r.workout === w)).map(w => trainModel(w, yoloRows)), real: realSources(yoloReal) };
            }
            if (out) {
                await writeFile(out, JSON.stringify(file));
                console.log('模型（全部受測者訓練）存到 ' + out);
            }
            if (moduleOut) {
                const totals = foldTotals(folds);
                const sum = key => addScores(totals.map(t => t[key]));
                const cvSummary = 'AI 模型猜對 ' + ratio(sum('forest').kind, sum('forest').n) + '、規則 ' + ratio(sum('rules').kind, sum('rules').n);
                const command = 'node tools/train.mjs ' + args.filter(a => a !== moduleOut && a !== '--module').join(' ') + ' --module ' + moduleOut;
                await writeFile(moduleOut, moduleText(file, command, cvSummary));
                console.log('網站用的模型存到 ' + moduleOut);
            }
        }
        return;
    }
    const parts = splitBySubject(rows, testSubjects);
    const problems = checkSplit(parts.train, parts.test);
    console.log(splitLine(parts));
    if (problems.length) {
        console.log('不訓練：' + problems.join('；'));
        process.exitCode = 1;
        return;
    }
    if (synth) console.log('其中 ' + synth + ' 列是合成的（示範動畫的火柴人，不是真人）：只能拿來試流程，準確率不能當成研究結果');
    const results = compareAll(parts.train, parts.test);
    console.log(resultLines(results).join('\n'));
    if (out) {
        const file = { version: 1, synthetic: synth > 0, subjects: [...new Set(parts.train.map(r => r.subject))].sort(), models: results.map(r => r.model) };
        await writeFile(out, JSON.stringify(file));
        console.log('模型存到 ' + out);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
