// Zenodo 的深蹲資料（公開資料集，12/8）：17 位真人的 MediaPipe 33 點（CSV，一個檔案一下）→ 網站的錄製檔 → 網站的算法（和重播分析同一套）
// 資料：Dai Zhiqiang, "Dataset for: Non-standard Squat Posture Detection Method Using Human Skeleton", Zenodo, 2026,
//   https://zenodo.org/records/18859797（CC BY 4.0：註明出處就能用）
// 原始資料不放進 repo（.gitignore 的 datasets/）；怎麼下載、結果、限制見 docs/zenodo-squat.md
// 用法（在專案資料夾）：
//   node tools/zenodo-squat.mjs datasets/zenodo-squat [--aspect 16:9] [--fps 30] [--out 報告.md]
//   資料夾裡是解壓縮出來的 00_Standard、01_Err_Shallow、02_Err_GoodMorning
// 報告：1. 拍攝角度（網站看成側面、斜側面還是正面）  2. 每一種深蹲網站數到幾下、判成什麼  3. 深度  4. 網站現在的 AI 模型
//   5. 試算：正面也數（看屁股的高度，tools/hip-count.mjs；12/9，門檻是用 MM-Fit 選的，選的時候沒看過這份資料）
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeRecording, VIEW_CODES } from '../js/data/replay-core.js';
import { judgeRep, modelSource } from '../js/analysis/ai-judge.js';
import { errorShort } from '../js/analysis/form.js';
import { DEPTH_RULE } from '../js/analysis/squat.js';
import { VIEW_NAMES } from '../js/analysis/view.js';
import { HIP_RULES, hipHeights, hipCount } from './hip-count.mjs';

// 試算正面也數用的門檻：這份資料只有深蹲（分析和報告用同一個，報告寫的門檻就是算的時候用的）
const HIP = HIP_RULES.squat;

// 三個資料夾（資料集的三種深蹲）→ 網站的說法
//   truth：要判成的（'good'，或 js/analysis/form.js 的錯誤代號）；depth：「太淺」，看網站每一下的深度（到位、再低一點、太淺）
//   早安式（good morning）：屁股往後推、上身往前倒，就是網站的「上身前傾」（lean）
export const CLASSES = new Map([
    ['00_Standard', { tag: 'Standard', name: '標準', truth: 'good' }],
    ['01_Err_Shallow', { tag: 'Shallow', name: '太淺', depth: true }],
    ['02_Err_GoodMorning', { tag: 'GM', name: '早安式', truth: 'lean' }]
]);
// 檔名：受測者（p01）、哪一種、第幾下；資料集自己的代號，不是名字
const FILE = /^p(\d{2})_(Standard|Shallow|GM)_(\d{2})\.csv$/;
// 欄位：Frame，再來是 33 個點各 x、y、z、v（可信度），和 MediaPipe 的順序一樣（js/skeleton/landmarks.js）
export const COLUMNS = ['Frame', ...Array.from({ length: 33 }, (_, i) => ['x', 'y', 'z', 'v'].map(k => k + '_' + i)).flat()];
const NUMBER = /^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;
export const MIN_FRAMES = 10, MAX_FRAMES = 3000;
const MAX_BYTES = 20e6;      // 一個檔案最大 20 MB（一下約 0.2 MB；3000 格約 4 MB）

// 一個 CSV 檔 → { frames: 每一格 33 點 { x, y, z, visibility } } 或 { why: 為什麼不能用 }
// 外面來的檔案可能被改過：欄位要完全一樣、每一格都要是數字（空的、Infinity、NaN 都不行）、Frame 要連號、範圍要合理
export function parseCsv(text) {
    if (typeof text !== 'string') return { why: '不是文字檔' };
    const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.length);
    if (lines[0] !== COLUMNS.join(',')) return { why: '欄位不對（要 Frame 和 33 個點的 x、y、z、v）' };
    const rows = lines.slice(1);
    if (rows.length < MIN_FRAMES || rows.length > MAX_FRAMES) return { why: '格數不對（' + MIN_FRAMES + '～' + MAX_FRAMES + ' 格）' };
    const frames = [];
    let first = null;
    for (let r = 0; r < rows.length; r++) {
        const cells = rows[r].split(',');
        if (cells.length !== COLUMNS.length || !cells.every(c => NUMBER.test(c))) return { why: '有一格不是 ' + COLUMNS.length + ' 個數字' };
        const v = cells.map(Number);
        if (first === null) first = v[0];
        if (v[0] !== first + r) return { why: 'Frame 沒有連號（中間少了格子）' };
        const points = [];
        for (let i = 0; i < 33; i++) {
            const [x, y, z, visibility] = v.slice(1 + 4 * i, 5 + 4 * i);
            // 比例座標：人在畫面裡是 0～1，MediaPipe 偶爾猜到畫面外面一點；差太多就是壞掉的檔案
            if (Math.abs(x) > 5 || Math.abs(y) > 5 || Math.abs(z) > 10 || visibility < 0 || visibility > 1) return { why: '點的座標或可信度超出範圍' };
            points.push({ x, y, z, visibility });
        }
        frames.push(points);
    }
    return { frames };
}

// 畫面大小：資料沒有寫畫面的寬高比，比例座標要乘上寬、高才量得到角度（docs/zenodo-squat.md「資料沒寫的兩件事」）
// 捷徑：預設 16:9。12/8 用兩條線索估過（肩寬＋髖寬、蹲到底時大腿變短多少），3:2～16:9 兩條線索最一致；--aspect 可以換
export const ASPECT = [16, 9];
export function frameSize([w, h] = ASPECT) {
    const height = 720;
    return { width: Math.round(height * w / h), height };
}

// 一下 → 錄製檔（js/data/replay-core.js 的 analyzeRecording 讀的格式）
// 捷徑：每秒 30 格。資料只有格子的編號、沒有時間；一下 56～133 格，每秒 30 格是 1.9～4.4 秒，是正常深蹲的速度
// 前後各補 pad 秒的第一格、最後一格（站直不動），和 EC3D 一樣（tools/ec3d-convert.mjs 的 PAD_S）：
//   腳跟離地要用「蹲下去前站直的 1 秒」當基準（js/analysis/form.js 的 HEEL_BASE）
export const PAD_S = 1.5;
export function toRecording(frames, { aspect = ASPECT, fps = 30, pad = PAD_S } = {}) {
    const { width, height } = frameSize(aspect);
    const n = Math.round(pad * fps);
    const all = [...Array(n).fill(frames[0]), ...frames, ...Array(n).fill(frames[frames.length - 1])];
    return {
        meta: { workout: 'squat', videoWidth: width, videoHeight: height },
        frames: all.map((raw, i) => ({ t: Math.round(i * 1000 / fps), raw, world: null }))
    };
}

// 網站把這一下看成哪一種拍攝角度：看得到人的格子裡最多的那一種（'side'、'oblique'、'front'，都看不出來是 null）
export function mainView(result) {
    const count = new Map();
    for (let i = 0; i < result.n; i++) {
        const v = result.present[i] ? VIEW_CODES[result.view[i]] : null;
        if (v) count.set(v, (count.get(v) || 0) + 1);
    }
    let best = null;
    for (const [v, c] of count) if (best === null || c > count.get(best)) best = v;
    return best;
}

// 整個資料夾：只認得 CLASSES 的三個資料夾、FILE 的檔名，其他的跳過、寫原因
// 回傳 { results: [{ folder, info（CLASSES 的那一筆）, subject（p01）, file, view, items（網站算到的每一下）,
//   hip（看屁股的高度數到幾下，量不到是 null） }], skipped: [{ file, why }] }
export async function analyzeFolder(base, { aspect = ASPECT, fps = 30 } = {}) {
    const results = [], skipped = [];
    const { width, height } = frameSize(aspect);
    for (const [folder, info] of CLASSES) {
        let names;
        try {
            names = (await readdir(join(base, folder))).sort();
        } catch {
            skipped.push({ file: folder, why: '沒有這個資料夾' });
            continue;
        }
        for (const file of names) {
            const name = folder + '/' + file;
            const m = FILE.exec(file);
            if (!m || m[2] !== info.tag) {
                skipped.push({ file: name, why: '檔名不對' });
                continue;
            }
            const path = join(base, folder, file);
            const st = await stat(path);
            if (!st.isFile() || st.size > MAX_BYTES) {
                skipped.push({ file: name, why: '不是檔案或太大' });
                continue;
            }
            const parsed = parseCsv(await readFile(path, 'utf8'));
            if (parsed.why) {
                skipped.push({ file: name, why: parsed.why });
                continue;
            }
            const rec = toRecording(parsed.frames, { aspect, fps });
            const r = await analyzeRecording(rec, width, height, { workout: 'squat' });
            results.push({ folder, info, subject: 'p' + m[1], file, view: mainView(r), items: r.reps, hip: hipCount(hipHeights(rec.frames), HIP) });
        }
    }
    return { results, skipped };
}

// 這一下：剛好數到一下才算（0 下是沒數到、2 下以上是多數了，都不拿來比）
const only = r => (r.items.length === 1 ? r.items[0] : null);
// 剛好數到 1 下、而且是看角度數的：正面數的那一下（12/14 起，看屁股的高度）沒有角度、沒判斷錯誤，判對、深度都不比
const angledOnly = r => { const it = only(r); return it && !it.front ? it : null; };
const hasError = (it, e) => (it.errors || []).includes(e);
const clean = it => !(it.errors || []).length;
// 判對：做對的沒報錯；做錯的報了那一種錯
const judgedRight = (info, it) => (info.truth === 'good' ? clean(it) : hasError(it, info.truth));

// 1. 拍攝角度：每位受測者幾下、網站看成哪一種、數到幾下
export function viewRows(results) {
    const subjects = [...new Set(results.map(r => r.subject))].sort();
    return subjects.map(subject => {
        const list = results.filter(r => r.subject === subject);
        const views = { side: 0, oblique: 0, front: 0, none: 0 };
        for (const r of list) views[r.view || 'none']++;
        return { subject, n: list.length, views, counted: list.filter(only).length };
    });
}

// 2. 每一種深蹲：幾下、數到（剛好 1 下）、沒數到、多數、沒報錯、報的錯、判對
export function classRows(results) {
    return [...CLASSES].map(([folder, info]) => {
        const list = results.filter(r => r.folder === folder);
        const judged = list.map(angledOnly).filter(Boolean);
        const errors = new Map();
        for (const it of judged) for (const e of it.errors || []) errors.set(e, (errors.get(e) || 0) + 1);
        return {
            folder, info, n: list.length, people: new Set(list.map(r => r.subject)).size,
            one: list.filter(only).length, front: list.filter(r => only(r) && only(r).front).length, judged: judged.length,
            zero: list.filter(r => !r.items.length).length, many: list.filter(r => r.items.length > 1).length,
            clean: judged.filter(clean).length, errors,
            right: info.truth ? judged.filter(it => judgedRight(info, it)).length : null
        };
    }).filter(r => r.n);
}

// 3. 深度：每一種深蹲數到的，網站判成到位、再低一點、太淺幾下；最低膝蓋角度（四捨五入，和網站運動中的提示一樣）
export function depthRows(results) {
    return [...CLASSES].map(([folder, info]) => {
        const judged = results.filter(r => r.folder === folder).map(angledOnly).filter(Boolean);
        const count = { good: 0, close: 0, shallow: 0 };
        for (const it of judged) if (Object.prototype.hasOwnProperty.call(count, it.depth)) count[it.depth]++;
        const mins = judged.map(it => it.min).filter(Number.isFinite).map(Math.round).sort((a, b) => a - b);
        return { folder, info, n: judged.length, count, median: mins.length ? mins[mins.length >> 1] : null, low: mins[0] ?? null, high: mins.length ? mins[mins.length - 1] : null };
    }).filter(r => r.n);
}

// 4. 網站現在的 AI 模型（js/analysis/ai-model.js；深蹲 12/15 起加了 Mendeley 的真人訓練，沒看過這份）：有網站說法的那幾種，AI 和規則各猜對幾下
export function aiRows(results) {
    return [...CLASSES].filter(([, info]) => info.truth).map(([folder, info]) => {
        let n = 0, ai = 0, rule = 0;
        for (const r of results.filter(x => x.folder === folder)) {
            const it = only(r);
            const j = it && judgeRep('squat', it);
            if (!j) continue;
            n++;
            if (j.ai.label === info.truth) ai++;
            if (j.rule === info.truth) rule++;
        }
        return { folder, info, n, ai, rule };
    }).filter(r => r.n);
}

// 5. 正面也數：每一種深蹲（一個檔是一下），網站剛好數到 1 下的（12/14 起正面也數）、試算看屁股的高度剛好 1 下、0 下、2 下以上、量不到
export function hipRows(results) {
    return [...CLASSES].map(([folder, info]) => {
        const list = results.filter(r => r.folder === folder);
        const hip = list.map(r => (Number.isInteger(r.hip) ? r.hip : null));
        return {
            folder, info, n: list.length, site: list.filter(only).length, one: hip.filter(h => h === 1).length,
            zero: hip.filter(h => h === 0).length, many: hip.filter(h => h !== null && h > 1).length, none: hip.filter(h => h === null).length
        };
    }).filter(r => r.n);
}

const frac = (a, n) => (n ? a + '／' + n + '（' + Math.round(a / n * 1000) / 10 + '%）' : '—');
const errorText = errors => (errors.size ? [...errors].map(([e, c]) => errorShort(e) + ' ' + c).join('、') : '—');
const target = info => (info.truth === 'good' ? '做對' : info.truth ? errorShort(info.truth) : '看深度（第 3 節）');

export function reportLines({ results, skipped }, { aspect = ASPECT, fps = 30 } = {}) {
    const lines = ['# Zenodo 深蹲資料：網站的判斷準不準', ''];
    const subjects = new Set(results.map(r => r.subject));
    const per = classRows(results).map(r => r.info.name + ' ' + r.n).join('、');
    lines.push('受測者 ' + subjects.size + ' 位、' + results.length + ' 下（' + per + '）；畫面寬高比假設 ' + aspect.join(':') + '、每秒 ' + fps + ' 格（資料沒有寫，見 docs/zenodo-squat.md）'
        + (skipped.length ? '；跳過 ' + skipped.length + ' 個（' + [...new Set(skipped.map(s => s.why))].join('、') + '）' : ''));
    lines.push('', '骨架是資料集作者用 MediaPipe 從影片算的（和網站同一種 AI），沒有附影片。', '');

    lines.push('## 1. 拍攝角度（網站看成哪一種，js/analysis/view.js）', '', '側面、斜側面看膝蓋的角度數；正面拍時角度不準，12/14 起改看屁股、只數次數（沒有角度、不判斷錯誤）。', '',
        '| 受測者 | 下數 | ' + VIEW_NAMES.side + ' | ' + VIEW_NAMES.oblique + ' | ' + VIEW_NAMES.front + ' | 看不出來 | 網站數到 |', '|---|---|---|---|---|---|---|');
    for (const r of viewRows(results)) lines.push('| ' + r.subject + ' | ' + r.n + ' | ' + r.views.side + ' | ' + r.views.oblique + ' | ' + r.views.front + ' | ' + r.views.none + ' | ' + r.counted + ' |');

    lines.push('', '## 2. 每一種深蹲：網站數到幾下、判成什麼', '', '剛好數到 1 下的才比。「判對」：做對的沒報錯、做錯的報了那一種錯；正面數的那一下只數次數，不比。', '',
        '| 資料集的標籤 | 對到網站的 | 人數 | 下數 | 數到 | 沒數到 | 多數 | 正面數的 | 沒報錯 | 報的錯 | 判對（看角度數的） |', '|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of classRows(results)) {
        lines.push('| ' + r.info.name + ' | ' + target(r.info) + ' | ' + r.people + ' | ' + r.n + ' | ' + r.one + ' | ' + r.zero + ' | ' + r.many + ' | ' + r.front + ' | ' + r.clean + ' | '
            + errorText(r.errors) + ' | ' + (r.right === null ? '—' : frac(r.right, r.judged)) + ' |');
    }

    lines.push('', '## 3. 深度（網站：' + DEPTH_RULE + '到位；只有看角度數的）', '', '| 資料集的標籤 | 數到 | 到位 | 再低一點 | 太淺 | 最低膝蓋角度（中位數，最小～最大） |', '|---|---|---|---|---|---|');
    for (const r of depthRows(results)) {
        lines.push('| ' + r.info.name + ' | ' + r.n + ' | ' + r.count.good + ' | ' + r.count.close + ' | ' + r.count.shallow + ' | '
            + (r.median === null ? '—' : r.median + '°（' + r.low + '～' + r.high + '°）') + ' |');
    }

    lines.push('', '## 4. 網站現在的 AI 模型', '', modelSource('squat') + '。', '', '| 資料集的標籤 | 下數 | AI 模型猜對 | 規則猜對 |', '|---|---|---|---|');
    const ai = aiRows(results);
    if (!ai.length) lines.push('| （沒有數到的） | 0 | — | — |');
    for (const r of ai) lines.push('| ' + r.info.name + ' | ' + r.n + ' | ' + frac(r.ai, r.n) + ' | ' + frac(r.rule, r.n) + ' |');

    lines.push('', '## 5. 正面也數：網站（邊做邊數）和試算（整組算完）', '',
        '網站：正面拍時看屁股往下多少，邊做邊數（12/22 起，js/analysis/front-count.js）。試算：12/9 的算法，看「屁股離腳踝多高」，站直時當作 1，低於 ' + HIP.down + ' 算蹲下、回到 ' + HIP.up + ' 以上算一下，'
        + '整組算完才數（tools/hip-count.mjs）。門檻是用 MM-Fit 選的，選的時候沒看過這份資料。一個檔是一下，應該剛好數到 1 下。', '',
        '| 資料集的標籤 | 下數 | 網站剛好 1 下 | 試算剛好 1 下 | 試算 0 下 | 試算 2 下以上 | 試算量不到（屁股、腳踝看不清楚） |', '|---|---|---|---|---|---|---|');
    for (const r of hipRows(results)) {
        lines.push('| ' + r.info.name + ' | ' + r.n + ' | ' + frac(r.site, r.n) + ' | ' + frac(r.one, r.n) + ' | ' + r.zero + ' | ' + r.many + ' | ' + r.none + ' |');
    }
    return lines;
}

// --aspect 16:9 → [16, 9]；寬高比要在 0.4～2.5 之間（直拍 9:16 到很寬的畫面）
export function parseAspect(text) {
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(String(text));
    if (!m) return null;
    const a = [Number(m[1]), Number(m[2])];
    return a[1] && a[0] / a[1] >= 0.4 && a[0] / a[1] <= 2.5 ? a : null;
}

export async function main(args) {
    let out = null, aspect = ASPECT, fps = 30;
    const paths = [];
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out') out = args[++i];
        else if (args[i] === '--aspect') aspect = parseAspect(args[++i]);
        else if (args[i] === '--fps') fps = Number(args[++i]);
        else paths.push(args[i]);
    }
    if (paths.length !== 1 || out === undefined || !aspect || !Number.isInteger(fps) || fps < 10 || fps > 120) {
        console.error('用法：node tools/zenodo-squat.mjs 資料夾 [--aspect 16:9] [--fps 30] [--out 報告.md]'
            + '（資料夾裡是解壓縮出來的 00_Standard、01_Err_Shallow、02_Err_GoodMorning，見 docs/zenodo-squat.md）');
        process.exitCode = 1;
        return;
    }
    const data = await analyzeFolder(paths[0], { aspect, fps });
    if (!data.results.length) {
        console.error('讀不到任何一下：' + (data.skipped.map(s => s.file + '（' + s.why + '）').slice(0, 5).join('、') || '資料夾是空的'));
        process.exitCode = 1;
        return;
    }
    const text = reportLines(data, { aspect, fps }).join('\n') + '\n';
    if (out) {
        await writeFile(out, text);
        console.log('報告存到 ' + out);
    } else {
        process.stdout.write(text);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
