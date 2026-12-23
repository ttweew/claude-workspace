// AI 模型的資料（11/2）：命令列版的實測報表「下載 AI 模型的資料」，同一套算法（js/data/report-core.js、test-report.js、dataset.js）
// 用法（在專案資料夾）：
//   node tools/dataset.mjs 實測檔或資料夾… --out ai_dataset.csv     讀實測模式錄的 JSON（資料夾裡的 .json 都讀；zip 先解開）
//     12/5 起也讀模型對照頁「下載標好的錄製檔」（一下一下標好答案的，js/data/labels.js），可以和實測檔放同一個資料夾
//   node tools/dataset.mjs --synthetic A,B,C --out ai_dataset.csv   還沒有真人實測檔時：合成的受測者（tests/synthetic-sets.mjs，不是真人）
//   加上 --test C：照受測者分成訓練（A、B）和測試（C），檢查有沒有混到（tools/split.mjs，11/2 保養）；混到時結束代碼是 1
// 沒寫 --out 就印到畫面；摘要（幾列、每種標記幾下、沒讀到的檔案、分法）印在錯誤輸出，不會混進 CSV
// 同一個人、同一個動作、同一組錄了好幾次：以最後一次為準（和實測報表一樣），前面的不放
// 11/3 訓練 AI 模型也用這裡的 buildDataset
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeParsed } from '../js/data/report-core.js';
import { parseRecording, needsFrameSize, analyzeRecording } from '../js/data/replay-core.js';
import { hasLabels, labelInfo, labeledItems } from '../js/data/labels.js';
import { keyOfFile, hasFeet, familyOf } from '../js/ai/models.js';
import { errorRule } from '../js/analysis/form.js';
import { setResult, markRedos, sortReport } from '../js/data/test-report.js';
import { datasetRows, datasetCsv, datasetSummary } from '../js/data/dataset.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { splitBySubject, checkSplit, splitLine } from './split.mjs';

// 標好答案的錄製檔（12/5，模型對照頁「下載標好的錄製檔」，js/data/labels.js）→ { rows（資料表的列）, missed（標了但重算時沒配到的下數）,
//   key（同一段影片的指紋）, startedAt（下載的時間，毫秒）}
// 用重播分析同一套算法重算一次，網站算到的每一下照時間配到標好的那一下（沒配到的不算）；每一下的標記就是標的答案
// blind：錄的模型判斷不了這一下的錯誤（YOLO 沒有腳；和實測檔一樣標，四個指標不算這些列）；family：哪一家的模型錄的（AI 模型分 MediaPipe、YOLO，要用對的那一個判斷）
export async function labeledSet(parsed, file) {
    const info = labelInfo(parsed.meta);
    if (!info) throw new Error('標好的答案對不上（動作、代號、每一下的標記或時間不對），檔案可能被修改或損壞');
    if (needsFrameSize(parsed.meta)) throw new Error('檔案沒有記錄畫面大小');
    const r = await analyzeRecording(parsed, parsed.meta.videoWidth, parsed.meta.videoHeight, { workout: info.workout });
    const model = keyOfFile(parsed.meta.model), feet = hasFeet(model), family = familyOf(model) || 'mediapipe';
    const synthetic = parsed.meta.synthetic === true;
    const matched = labeledItems(info, r.reps);
    const rows = matched.map(({ item, condition, name }, i) => {
        const [row] = datasetRows({ subject: info.subject, workout: info.workout, condition, name }, [item], { file, synthetic });
        const rule = errorRule(info.workout, condition);
        return Object.assign(row, { n: i + 1, blind: !!(rule && rule.feet) && !feet, family });
    });
    const started = Date.parse(parsed.meta.startedAt);
    return { rows, missed: info.reps.length - matched.length, key: skeletonKey(parsed.frames), startedAt: Number.isFinite(started) ? started : 0 };
}

// 同一段影片的指紋：每一格的時間和骨架。同一次分析下載好幾次（標錯了重標、代號打錯重下載）的檔案，骨架一模一樣
// 捷徑：只認得同一次分析下載的；同一段影片重新分析（換模型、換每秒格數），骨架不一樣，會當成兩段影片、算兩次。
//   要改：模型對照頁下載時在 meta 記影片的指紋（不記檔名：檔名可能有人名）
function skeletonKey(frames) {
    const h = createHash('sha256');
    for (const f of frames) h.update(JSON.stringify([f.t, f.raw]));
    return h.digest('hex');
}

// 同一段影片標了好幾次：以最後下載的為準（和實測檔「同一組錄了好幾次，以最後一次為準」一樣），前面的不放；照原本的順序
function latestLabeled(sets) {
    const last = new Map();
    for (const s of sets) {
        const before = last.get(s.key);
        if (!before || s.startedAt >= before.startedAt) last.set(s.key, s);
    }
    const kept = new Set(last.values());
    return sets.filter(s => kept.has(s));
}

// sources：[{ name（檔名）, text（檔案內容） }] → { rows（資料表的每一列）, redos（重錄、沒放進來的組數）, failed（[{ name, why }]）,
//   labels（標好答案的錄製檔：{ files（用了幾份）, rows（幾下）, missed（標了但重算時沒數到的下數）, relabeled（同一段影片重標、沒放進來的份數）}）}
// 12/5 起也讀標好答案的錄製檔（labeledSet）：一下一下標的，不是一組一種，放在實測檔的列後面
export async function buildDataset(sources) {
    const sets = [], failed = [], labeled = [];
    for (const s of sources) {
        try {
            const parsed = parseRecording(s.text);
            if (hasLabels(parsed.meta)) {
                labeled.push(await labeledSet(parsed, s.name));
                continue;
            }
            const r = await analyzeParsed(parsed);
            const set = setResult(r.info, r.items, r.kind, r.startedAt, s.name, r.model, r.more);
            // blind：錄的模型判斷不了這組要做的錯誤（YOLO 沒有腳；實測報表一樣標，四個指標不算這些列；CSV 只寫 DATASET_HEAD 那幾欄）；family：哪一家的模型錄的
            set.dataset = datasetRows(r.info, r.items, { file: s.name, synthetic: r.synthetic }).map(d => Object.assign(d, { blind: set.blind, family: set.family }));
            sets.push(set);
        } catch (err) {
            failed.push({ name: s.name, why: err instanceof SyntaxError ? '檔案內容不完整或格式不正確' : err.message });
        }
    }
    sortReport(markRedos(sets));
    const kept = latestLabeled(labeled);
    const labeledRows = kept.flatMap(s => s.rows);
    return {
        rows: sets.filter(s => !s.redo).flatMap(s => s.dataset).concat(labeledRows),
        redos: sets.filter(s => s.redo).length,
        failed,
        labels: { files: kept.length, rows: labeledRows.length, missed: kept.reduce((n, s) => n + s.missed, 0), relabeled: labeled.length - kept.length }
    };
}

// 標好答案的錄製檔那幾行（summaryLines、tools/train.mjs 印出來）；沒有這種檔案時是空的
export function labelLines(labels) {
    if (!labels || !(labels.files + labels.relabeled)) return [];
    // 一份可能是深蹲（下）也可能是棒式（次）：用「列」「個」，不分動作
    const lines = ['標好答案的錄製檔 ' + labels.files + ' 份：' + labels.rows + ' 列（模型對照頁一下一下標的）'];
    if (labels.missed) lines.push('  標了但重算時沒數到的 ' + labels.missed + ' 個沒有放進來');
    if (labels.relabeled) lines.push('  同一段影片標了好幾次：' + labels.relabeled + ' 份沒有放進來（以最後下載的為準）');
    return lines;
}

// 檔案或資料夾 → sources（資料夾只讀第一層的 .json，照檔名排；tools/train.mjs 也用）
export async function readSources(paths) {
    const sources = [];
    for (const p of paths) {
        if ((await stat(p)).isDirectory()) {
            const names = (await readdir(p)).filter(n => /\.json$/i.test(n)).sort();
            for (const n of names) sources.push({ name: n, text: await readFile(join(p, n), 'utf8') });
        } else {
            sources.push({ name: p.split(/[\\/]/).pop(), text: await readFile(p, 'utf8') });
        }
    }
    return sources;
}

// 摘要（給人看的幾行）
export function summaryLines({ rows, redos, failed, labels }) {
    const d = datasetSummary(rows);
    const lines = ['AI 模型的資料：' + d.rows + ' 列（受測者：' + (d.subjects.join('、') || '沒有') + '）'];
    for (const g of d.groups) lines.push('  ' + WORKOUTS[g.workout].name + ' ' + g.name + '：' + g.n + (WORKOUTS[g.workout].kind === 'hold' ? ' 次' : ' 下'));
    if (redos) lines.push('重錄的 ' + redos + ' 組沒有放進來（以最後一次為準）');
    lines.push(...labelLines(labels));
    if (d.synthetic) lines.push('其中 ' + d.synthetic + ' 列是合成的（示範動畫的火柴人，不是真人）：只能拿來試流程');
    for (const f of failed) lines.push('沒有讀到 ' + f.name + '：' + f.why);
    return lines;
}

async function main(args) {
    let out = null, synthetic = null, testSubjects = null;
    const paths = [];
    const codes = text => String(text || '').split(',').map(c => c.trim()).filter(Boolean);
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out') out = args[++i];
        else if (args[i] === '--synthetic') synthetic = args[++i];
        else if (args[i] === '--test') testSubjects = codes(args[++i]);
        else paths.push(args[i]);
    }
    if (!paths.length && !synthetic) {
        console.error('用法：node tools/dataset.mjs 實測檔或資料夾… [--out ai_dataset.csv] [--test C]，或 node tools/dataset.mjs --synthetic A,B,C [--out …] [--test C]');
        process.exitCode = 1;
        return;
    }
    const sources = await readSources(paths);
    if (synthetic) {
        const { syntheticSubject } = await import('../tests/synthetic-sets.mjs');
        for (const code of codes(synthetic)) sources.push(...syntheticSubject(code));
    }
    const result = await buildDataset(sources);
    const csv = datasetCsv(result.rows);
    if (out) await writeFile(out, csv);
    else process.stdout.write(csv);
    console.error(summaryLines(result).join('\n'));
    if (testSubjects) {
        const parts = splitBySubject(result.rows, testSubjects);
        const problems = checkSplit(parts.train, parts.test);
        console.error(splitLine(parts));
        console.error(problems.length ? '檢查：' + problems.join('；') : '檢查：沒有混到（每位受測者只在一邊）');
        if (problems.length) process.exitCode = 1;
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
