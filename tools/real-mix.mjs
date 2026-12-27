// 網站的 AI 加真人資料會不會變好（12/15，④）：Mendeley 做對的深蹲、伏地挺身（CC BY 4.0，側面、MediaPipe），
//   加上「用他們的動作做出來的錯誤」，和現在的 AI（只用火柴人訓練）比。先比再換：這個工具只比，網站的 AI 不會因為跑它而改變
// 12/23 再加 MM-Fit（CC BY 4.0）的弓箭步、伏地挺身：弓箭步的 AI 以前只看過火柴人，真人做對的也只有五成多的把握（docs/score.md）
// 為什麼要做出錯誤：12/5 EC3D 的經驗（tools/ec3d-mix.mjs、docs/ec3d.md）：真人只有「做對」的例子時，AI 會學成「看起來像真人就是做對」。
//   Mendeley 只標了做對、做錯，做錯的多半是蹲太淺、沒寫是哪一種錯，所以拿做對的錄製檔改出每一種錯（MADE），每一種錯都有真人的樣子
// 用法（在專案資料夾）：
//   node tools/real-mix.mjs datasets/mendeley/rec [--alex datasets/alexgym] [--zenodo datasets/zenodo-squat] [--ec3d datasets/ec3d/ec3d.json] [--out 報告.md]
//   node tools/real-mix.mjs datasets/mendeley/rec --rows tools/data/mendeley-rows.json   （12/15 第 2 步）存訓練用的資料表（每一下量到的數字），
//     tools/train.mjs --real 讀它訓練網站的 AI；只存數字，不存骨架、影片（CC BY 4.0 改作要註明出處：檔案裡寫了）
//   node tools/real-mix.mjs --mmfit datasets/mmfit/rec,datasets/mmfit/rec2 --rows tools/data/mmfit-rows.json   （12/23）MM-Fit 的另外存一份
//   node tools/real-mix.mjs datasets/mendeley/rec --mmfit datasets/mmfit/rec,datasets/mmfit/rec2 --yolo --rows tools/data/yolo-rows.json
//     （12/23）同樣的影片用 YOLO 量的，訓練選 YOLO 時用的 AI 模型（docs/score.md）
//   錄製檔：模型對照頁算的 subject_XXX_<squat|push_up>_good_side_A.json（模型 A，MediaPipe lite；tools/mendeley.mjs 的檔名）
//   --mmfit：MM-Fit 的錄製檔資料夾（wXX_<pushups|lunges>_<開始的格數>_A.json；tools/mmfit.mjs 的檔名），好幾個用逗號分開；和 Mendeley 一起比
//   --alex、--zenodo、--ec3d：另外三份公開資料，只拿來測（不拿來訓練；ALEX-GYM-1、EC3D 沒寫授權條款），沒給就不比
//   約 5 分鐘（每一段要用網站的算法算 3 次：原本的、兩種做出來的錯）
// 比的方法：Mendeley 每次留一位當測試（訓練時沒看過的人）；火柴人是沒看過的 I、J、K；另外三份資料用 Mendeley 全部的人訓練
// 訓練 AI 模型用（tools/），網站不用；怎麼做、結果、限制見 docs/real-mix.md
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRecording, analyzeRecording, needsFrameSize } from '../js/data/replay-core.js';
import { datasetRows } from '../js/data/dataset.js';
import { trainModel, predictModel } from '../js/analysis/forest.js';
import { errorShort, errorRule } from '../js/analysis/form.js';
import { featureColumns } from '../js/analysis/features.js';
import { headFacing } from '../js/analysis/view.js';
import { rulePrediction, score, addScores, ratio, SOURCES, standardLabel } from './evaluate.mjs';
import { buildDataset } from './dataset.mjs';
import { parseName, misfiled, EXERCISES } from './mendeley.mjs';

// ---------- 做出來的錯誤 ----------
// 拿真人做對的錄製檔，只改「做的時候」的那幾格，量起來就是那一種錯：
//   深蹲照膝蓋彎多少慢慢加上去（膝蓋 160° 開始、120° 以下全部）：站直的格子不改。站直時網站會校正手機的傾斜（tracker.js 的校正），
//     站直也前傾的話會被當成手機歪掉、扣回去；突然跳過去的話，網站的平滑、擋鬼點會把那幾格當成點跳掉
//   伏地挺身：身體橫躺的格子（肩到腳踝比較橫）才改，趴下前、起身後站著的格子不改
// 錄製檔的點是畫面上的比例位置（0～1），轉角度、移動要先換成像素（畫面不是正方形）
const HIP = [23, 24], HEEL = [29, 30], UPPER_LAST = 22;   // MediaPipe 33 點的編號（js/skeleton/landmarks.js）：0～22 是頭、肩、手
const clamp01 = v => Math.max(0, Math.min(1, v));
const angleAt = (a, b, c) => {
    const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y;
    const d = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    return d ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / d))) * 180 / Math.PI : 180;
};
const pixel = (p, W, H) => ({ x: p.x * W, y: p.y * H });
// 兩腳比較彎的那一腳的膝蓋角度（像素算的）
function kneeOf(raw, W, H) {
    const at = (h, k, a) => angleAt(pixel(raw[h], W, H), pixel(raw[k], W, H), pixel(raw[a], W, H));
    return Math.min(at(23, 25, 27), at(24, 26, 28));
}
// 蹲下去多少（0～1）：深蹲膝蓋 160° 是 0、120° 以下是 1；弓箭步站著時兩腳前後分開，膝蓋本來就有點彎，從 150° 開始
export const DEPTH = { squat: [160, 120], lunge: [150, 110] };
const amountOf = (raw, W, H, [from, full]) => clamp01((from - kneeOf(raw, W, H)) / (from - full));
export const squatAmount = (raw, W, H) => amountOf(raw, W, H, DEPTH.squat);
// 面向畫面右邊是 1、左邊是 -1：每一格看比較清楚那一腳的腳尖在腳跟的哪一邊，多數決
//   YOLO 沒有腳跟、腳尖（12/23）：看頭朝哪邊（鼻子在耳朵的哪一邊，和網站用 YOLO 時一樣，view.js 的 headFacing）
export function facingOf(parsed) {
    let foot = 0, head = 0;
    for (const f of parsed.frames) {
        const r = f.raw;
        if (!r) continue;
        const [heel, toe] = r[29].visibility + r[31].visibility >= r[30].visibility + r[32].visibility ? [29, 31] : [30, 32];
        foot += Math.sign(r[toe].x - r[heel].x);
        head += Math.sign(headFacing(r, parsed.meta.videoWidth, parsed.meta.videoHeight) || 0);
    }
    return (foot || head) >= 0 ? 1 : -1;
}
const editFrames = (parsed, fn) => ({ ...parsed, frames: parsed.frames.map(f => (f.raw ? { ...f, raw: fn(f.raw) } : f)) });

// 上身前傾：頭、肩、手繞兩髖中間往面向的方向多轉 deg 度（12/5 EC3D 做出來的前傾也是 35°，tools/ec3d-mix.mjs）
export function leanRecording(parsed, deg, depth = DEPTH.squat) {
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight, dir = facingOf(parsed);
    return editFrames(parsed, raw => {
        const amount = amountOf(raw, W, H, depth);
        if (!amount) return raw;   // 站直的格子一個位元都不改
        const th = dir * deg * amount * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
        const hx = (raw[23].x + raw[24].x) / 2 * W, hy = (raw[23].y + raw[24].y) / 2 * H;
        // 畫面的 y 往下：面向右邊時往前倒是順時針（頭頂往右下）
        return raw.map((p, j) => {
            if (j > UPPER_LAST) return p;
            const dx = p.x * W - hx, dy = p.y * H - hy;
            return { ...p, x: (hx + c * dx - s * dy) / W, y: (hy + s * dx + c * dy) / H };
        });
    });
}

// 腳跟離地：兩腳的腳跟往上移 frac 倍的小腿長（這一格膝蓋到腳踝的長度）
export function heelRecording(parsed, frac) {
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
    return editFrames(parsed, raw => {
        const up = frac * squatAmount(raw, W, H);
        if (!up) return raw;
        return raw.map((p, j) => {
            if (!HEEL.includes(j)) return p;
            const knee = pixel(raw[j - 4], W, H), ankle = pixel(raw[j - 2], W, H);   // 腳跟 29、30 → 膝蓋 25、26，腳踝 27、28
            return { ...p, y: p.y - up * Math.hypot(knee.x - ankle.x, knee.y - ankle.y) / H };
        });
    });
}

// 弓箭步前膝超過腳尖（12/23）：前腳的膝蓋、屁股、上身一起往前推，推到膝蓋比腳尖前面 past 倍小腿長（form.js 的 kneePastToe 量的那個）
//   前腳：腳踝在面向的方向上比較前面的那一隻（和 form.js 的 frontLeg 一樣）；本來就超過這麼多的不動；兩腳踩著的地方都不動
export function kneeRecording(parsed, past) {
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight, dir = facingOf(parsed);
    return editFrames(parsed, raw => {
        const amount = amountOf(raw, W, H, DEPTH.lunge);
        if (!amount) return raw;
        const f = raw[27].x * dir > raw[28].x * dir ? 0 : 1, knee = 25 + f, ankle = 27 + f, toe = 31 + f;
        const shank = Math.hypot((raw[knee].x - raw[ankle].x) * W, (raw[knee].y - raw[ankle].y) * H);
        const now = (raw[knee].x - raw[toe].x) * W * dir / shank;
        const push = Math.max(0, past - now) * shank * amount * dir / W;
        if (!(Math.abs(push) > 0)) return raw;
        return raw.map((p, j) => (j <= HIP[1] || j === knee ? { ...p, x: p.x + push } : p));
    });
}

// 伏地挺身塌腰（frac > 0：髖往下）、屁股太高（frac < 0：往上）：兩髖往「肩到腳踝的直線」的垂直方向移 frac 倍的直線長度
//   0.12 是身體彎約 27°（form.js 的 hipSag、bendDegrees：2·atan(2·0.12)）；規則的門檻是塌腰 16°、屁股太高 20°
export function hipsRecording(parsed, frac) {
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
    const mid = (raw, a, b) => ({ x: (raw[a].x + raw[b].x) / 2 * W, y: (raw[a].y + raw[b].y) / 2 * H });
    return editFrames(parsed, raw => {
        const sh = mid(raw, 11, 12), an = mid(raw, 27, 28);
        const len = Math.hypot(an.x - sh.x, an.y - sh.y);
        if (!(len > 1) || Math.abs(an.y - sh.y) > Math.abs(an.x - sh.x)) return raw;
        // 直線的法向量取往下（畫面的 y 變大）的那一邊，和 form.js 的 hipSag 一樣
        let nx = -(an.y - sh.y) / len, ny = (an.x - sh.x) / len;
        if (ny < 0) { nx = -nx; ny = -ny; }
        return raw.map((p, j) => (HIP.includes(j) ? { ...p, x: p.x + frac * len * nx / W, y: p.y + frac * len * ny / H } : p));
    });
}

// 每個動作做哪幾種錯、做多大（12/28 改成從很小到很大；一段的第幾下輪流用一種）
//   以前每一種錯只做一種、很大的（上身多傾 35°、屁股抬高 12%），標準以內的一點點偏差 AI 沒看過，學到的界線就在「真人的做對」和那麼大的錯中間：
//   弓箭步前傾 17° 就說錯（標準 30°）、伏地挺身屁股高 10° 就說太高（標準 20°）。物理治療師標「做對」的真人（REHAB24-6，側面），
//   弓箭步 33 下它只說對 19 下、手撐桌子的伏地挺身 46 下只說對 22 下；規則是 32、40 下（docs/score.md「AI 和規則用同一把尺」）
//   現在大小跨過標準的兩邊：量出來超過標準才標做錯，沒超過的標做對（standardLabel）
//   大小照「大約一半超過標準、一半沒有」挑的。加上每個人本來的樣子，量到的（中間九成）：深蹲前傾 21～78°（標準 50°）、腳跟 −9～36%（12%）、
//   塌腰 2～37°（16°）、屁股太高 0～35°（20°）、弓箭步前傾 10～44°（30°）、前膝超過腳尖 0～32%（10%）
export const MADE = {
    squat: [
        { condition: 'lean', sizes: [4, 8, 14, 22, 35], make: leanRecording },
        { condition: 'heel', sizes: [0.06, 0.11, 0.16, 0.22, 0.3], make: heelRecording }
    ],
    pushup: [
        { condition: 'sag', sizes: [0.03, 0.05, 0.07, 0.09, 0.12], make: hipsRecording },
        { condition: 'pike', sizes: [-0.04, -0.065, -0.09, -0.12, -0.15], make: hipsRecording }
    ],
    lunge: [
        { condition: 'lean', sizes: [10, 17, 24, 31, 38], make: (p, deg) => leanRecording(p, deg, DEPTH.lunge) },
        { condition: 'knee', sizes: [0, 0.05, 0.12, 0.18, 0.25], make: kneeRecording }
    ]
};
export const REAL_WORKOUTS = Object.keys(MADE);
// YOLO 沒有腳跟、腳尖（12/23）：要看腳的錯量不到，不做也不學（form.js 標 feet 的規則）
const usable = (workout, yolo) => MADE[workout].filter(m => !yolo || !errorRule(workout, m.condition).feet);

// ---------- 真人的資料 ----------
const MAX_BYTES = 50e6;
// 要用的錄製檔：做對、側面、模型 A（MediaPipe lite）。做錯的不用：沒寫是哪一種錯，多半是蹲太淺（不是錯誤種類）
//   yolo（12/23）：模型 B（YOLO26n）的錄製檔，訓練選 YOLO 時用的 AI 模型
const wanted = (info, yolo) => info && info.quality === 'good' && info.camera === 'side' && info.side === (yolo ? 'B' : 'A');

// 一個錄製檔 → 資料表的列（做對的、做出來的，照標準標），不能用的回傳 { why }；格式對的才讀（外面來的檔案可能被改過）
// keep：這一下要不要（MM-Fit 沒標對錯，規則說有錯的不當做對）
async function recordingRows(path, name, { subject, workout, yolo = false, keep = () => true }) {
    const st = await stat(path);
    if (!st.isFile() || st.size > MAX_BYTES) return { why: '不是檔案或太大' };
    let parsed;
    try {
        parsed = parseRecording(await readFile(path, 'utf8'));
    } catch {
        return { why: '不是網站的錄製檔' };
    }
    if (parsed.meta.workout !== workout || needsFrameSize(parsed.meta)) return { why: '動作不對或沒有記錄畫面大小' };
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
    const reps = async (condition, change) => datasetRows({ subject, workout, condition, name: '' }, (await analyzeRecording(change(parsed), W, H, { workout })).reps, { file: name + (condition === 'good' ? '' : '+' + condition) });
    const rows = await reps('good', p => p);
    for (const { condition, sizes, make } of usable(workout, yolo)) {
        for (const [i, size] of sizes.entries()) rows.push(...(await reps(condition, p => make(p, size))).filter(r => r.n % sizes.length === i).map(standardLabel).filter(Boolean));
    }
    return { rows: rows.filter(keep) };
}

// Mendeley 的資料夾 → { rows（資料表的列：做對的、做出來的錯）, skipped: [{ file, why }] }
// 受測者的代號照資料集的（s001），每一段用網站的算法（重播分析同一套）算
export async function realRows(dir, { yolo = false } = {}) {
    const rows = [], skipped = [];
    for (const name of (await readdir(dir)).sort()) {
        if (!name.endsWith('.json') || name.endsWith('_run.json')) continue;
        const info = parseName(name);
        if (!wanted(info, yolo)) continue;
        const wrong = misfiled(info);
        if (wrong) {
            skipped.push({ file: name, why: wrong });
            continue;
        }
        const r = await recordingRows(join(dir, name), name, { subject: info.subject, workout: EXERCISES[info.exercise].workout, yolo });
        if (r.why) skipped.push({ file: name, why: r.why });
        else rows.push(...r.rows);
    }
    return { rows, skipped };
}

// MM-Fit 的資料夾（12/23，tools/mmfit.mjs 的檔名）→ 一樣的 { rows, skipped }
//   弓箭步、伏地挺身，模型 A；深蹲都面對鏡頭（只數次數，沒有姿勢的數字），不用
//   受測者的代號是第幾段錄影（m00～m20）：作者沒寫每一段是誰，同一段的幾組不能一組訓練、一組測試
//   沒標做得對不對，所以做對的只留規則也沒報錯的（捷徑：AI 在這些人身上學到的「做對」就會接近規則；有人標過對錯的資料來了再換）；
//   每一種錯都沒量到的那一下不用（和網站一樣：看不清楚姿勢的 AI 不判，js/analysis/ai-judge.js 的 judgeRep）
const MMFIT_FILE = /^w(\d{2})_(pushups|lunges)_(\d{1,6})_([AB])\.json$/;
const MMFIT_WORKOUT = new Map([['pushups', 'pushup'], ['lunges', 'lunge']]);
export async function mmfitRows(dirs, { yolo = false } = {}) {
    const rows = [], skipped = [], sets = new Map();
    const files = [];
    for (const dir of dirs) for (const name of await readdir(dir)) { const m = MMFIT_FILE.exec(name); if (m && m[4] === (yolo ? 'B' : 'A')) files.push({ dir, name, m }); }
    files.sort((a, b) => a.m[1].localeCompare(b.m[1]) || a.m[2].localeCompare(b.m[2]) || a.m[3] - b.m[3]);
    for (const { dir, name, m } of files) {
        const key = 'w' + m[1] + '_' + m[2], workout = MMFIT_WORKOUT.get(m[2]);
        sets.set(key, (sets.get(key) || 0) + 1);
        const measured = r => MADE[workout].some(({ condition }) => typeof r.features[condition] === 'number');
        const r = await recordingRows(join(dir, name), key + '_' + sets.get(key), {
            subject: 'm' + m[1], workout, yolo, keep: x => measured(x) && (x.condition !== 'good' || !x.ruleErrors.length)
        });
        if (r.why) skipped.push({ file: name, why: r.why });
        else rows.push(...r.rows);
    }
    return { rows, skipped };
}

// ---------- 存成資料表（12/15 第 2 步：tools/train.mjs --real 讀） ----------
// 每一下一筆：s 受測者（資料集的代號）、w 動作、c 標記、f 從哪一段來（檔名的前面＋做出來的錯）、n 第幾下、x 特徵、e 規則報的錯
export const ROWS_SOURCE = 'Mendeley Data「A Multi-View Raw Video Dataset of Seven Fitness Exercises with Good/Bad Form Labels」'
    + 'https://data.mendeley.com/datasets/kgbb3yn47p/3（CC BY 4.0）；做對的錄製檔用網站的算法量的數字，錯誤是用他們的動作做出來的（tools/real-mix.mjs、docs/real-mix.md）';
export const MMFIT_SOURCE = 'MM-Fit（D. Strömbäck, S. Huang, V. Radu, IMWUT 4(4), 2020）的影片 https://zenodo.org/records/7672767（CC BY 4.0）；'
    + '用網站的算法量的數字，只留規則沒報錯的，錯誤是用他們的動作做出來的（tools/real-mix.mjs、docs/score.md）';
export function rowsTable(rows, source = ROWS_SOURCE) {
    return {
        source, version: 1,
        rows: rows.map(r => ({ s: r.subject, w: r.workout, c: r.condition, f: r.file.replace(/_good_side_[AB]\.json/, ''), n: r.n, x: r.features, e: r.ruleErrors }))
    };
}

// 資料表 → 資料表的列（js/data/dataset.js 的格式）；外面來的檔案可能被改過，每一筆都比對清單、數字的樣子，不對就整份不用（丟出原因）
const SUBJECT = /^(s\d{3}|m\d{2})$/, FROM = /^(subject_\d{3}_(squat|push_up)|w\d{2}_(pushups|lunges)_\d{1,2})(\+(lean|heel|sag|pike|knee))?$/;
const isNum = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6;
export function readRowsTable(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('不是 JSON');
    }
    if (!data || typeof data !== 'object' || data.version !== 1 || !Array.isArray(data.rows) || !data.rows.length || data.rows.length > 100000) {
        throw new Error('不是 tools/real-mix.mjs --rows 存的資料表');
    }
    return data.rows.map((r, i) => {
        const bad = why => new Error('第 ' + (i + 1) + ' 筆' + why);
        if (!r || typeof r !== 'object') throw bad('不是一筆資料');
        const w = r.w;
        if (!REAL_WORKOUTS.includes(w)) throw bad('的動作不認得');
        if (!(r.c === 'good' || MADE[w].some(m => m.condition === r.c))) throw bad('的標記不認得');
        if (typeof r.s !== 'string' || !SUBJECT.test(r.s) || typeof r.f !== 'string' || !FROM.test(r.f)) throw bad('的代號、來源不對');
        if (!Number.isInteger(r.n) || r.n < 1 || r.n > 10000) throw bad('的第幾下不對');
        if (!r.x || typeof r.x !== 'object' || Array.isArray(r.x)) throw bad('沒有特徵');
        const features = {};
        for (const { key } of featureColumns(w)) {
            const v = Object.prototype.hasOwnProperty.call(r.x, key) ? r.x[key] : null;
            if (v !== null && !isNum(v)) throw bad('的「' + key + '」不是數字');
            features[key] = v;
        }
        if (!Array.isArray(r.e) || !r.e.every(id => typeof id === 'string' && errorRule(w, id))) throw bad('的規則報的錯不認得');
        return { file: r.f, subject: r.s, workout: w, condition: r.c, conditionName: '', n: r.n, features, ruleErrors: [...r.e], synthetic: false };
    });
}

// ---------- 訓練法、比 ----------
const of = (rows, w) => rows.filter(r => r.workout === w);
export const VARIANTS = [
    { id: 'synthetic', name: '只有火柴人', rows: (w, syn) => of(syn, w) },
    { id: 'good', name: '火柴人＋真人做對', rows: (w, syn, real) => of(syn, w).concat(of(real, w).filter(r => r.condition === 'good')) },
    { id: 'made', name: '火柴人＋真人做對＋做出來的錯（網站現在的，12/15 起）', rows: (w, syn, real) => of(syn, w).concat(of(real, w)) },
    { id: 'realOnly', name: '只用真人（做對＋做出來的錯）', rows: (w, syn, real) => of(real, w) }
];

// 每一種標記猜對幾下：{ 標記: { hit, n } }，幾份成績加起來（evaluate.mjs 的 addScores 不加 perClass）
export function addPerClass(list) {
    const out = {};
    for (const s of list) {
        for (const [c, v] of Object.entries(s.perClass || {})) {
            const o = out[c] || (out[c] = { hit: 0, n: 0 });
            o.hit += v.hit;
            o.n += v.n;
        }
    }
    return out;
}

// 另外的資料（只拿來測：深蹲、弓箭步）：good（做對的判成做對）、heel（腳跟離地的判成腳跟離地）、flatHeel（腳掌貼地的判成腳跟離地）、
//   knee（膝蓋超過腳尖的判成膝蓋超過腳尖，弓箭步）
function external(sets, predict, w) {
    const out = {};
    for (const [key, all] of Object.entries(sets)) {
        const rows = of(all, w);
        if (!rows.length) continue;
        const hit = (truth, label) => { const list = rows.filter(r => r.condition === truth); return { hit: list.filter(r => predict(r) === label).length, n: list.length }; };
        out[key] = { good: hit('good', 'good'), heel: hit('heel', 'heel'), flatHeel: hit('good', 'heel'), knee: hit('knee', 'knee') };
    }
    return out;
}

// 做出來的、沒超過標準的（標成做對，檔名有「+」）另外算一欄：差一點點、還算對的人會不會被說錯（12/28）
const kindOf = r => (r.condition === 'good' && /\+/.test(r.file) ? 'near' : r.condition);

// 伏地挺身兩份資料都有（受測者代號的第一個字看得出來，evaluate.mjs 的 SOURCES）：做對的分開寫，看得出是不是只對其中一份準
const goodBySource = (rows, predict) => {
    const out = {};
    for (const r of rows.filter(r => kindOf(r) === 'good')) {
        const o = out[r.subject[0]] || (out[r.subject[0]] = { hit: 0, n: 0 });
        o.n++;
        if (predict(r) === 'good') o.hit++;
    }
    return out;
};
const addHits = list => {
    const out = {};
    for (const one of list) for (const [k, v] of Object.entries(one)) { const o = out[k] || (out[k] = { hit: 0, n: 0 }); o.hit += v.hit; o.n += v.n; }
    return out;
};
const scoreKinds = (rows, labels) => ({ ...score(rows, labels), perClass: addHits(rows.map((r, i) => ({ [kindOf(r)]: { hit: labels[i] === r.condition ? 1 : 0, n: 1 } }))) });

// real：realRows 的列；synTrain、synTest：火柴人 A～H、I～K（tools/train.mjs 的 cartoonRows）；
// externals：{ alex, zenodo, ec3d: 深蹲（condition 'good' 或 'heel'）、弓箭步（'good' 或 'knee'）的列 }
// → { workout: { subjects, counts, results: [{ variant, real（每次留一位）, perClass, good（做對的，照哪一份資料分）, synthetic（I、J、K）, external }], rules } }
export function compareReal({ real, synTrain, synTest, externals = {} }) {
    const out = {};
    for (const w of REAL_WORKOUTS) {
        const all = of(real, w);
        if (!all.length) continue;
        const subjects = [...new Set(all.map(r => r.subject))].sort();
        const counts = {};
        for (const r of all) counts[kindOf(r)] = (counts[kindOf(r)] || 0) + 1;
        const ruleScores = subjects.map(s => { const te = all.filter(r => r.subject === s); return scoreKinds(te, te.map(rulePrediction)); });
        const results = VARIANTS.map(variant => {
            const goods = [];
            const per = subjects.map(s => {
                const tr = variant.rows(w, synTrain, all.filter(r => r.subject !== s));
                const te = all.filter(r => r.subject === s);
                if (!tr.length) return null;
                const model = trainModel(w, tr), predict = r => predictModel(model, r.features).label;
                goods.push(goodBySource(te, predict));
                return scoreKinds(te, te.map(predict));
            }).filter(Boolean);
            const full = variant.rows(w, synTrain, all);
            const model = full.length ? trainModel(w, full) : null;
            const st = of(synTest, w);
            return {
                variant, real: addScores(per), perClass: addPerClass(per), good: addHits(goods),
                synthetic: model ? score(st, st.map(r => predictModel(model, r.features).label)) : null,
                external: model ? external(externals, r => predictModel(model, r.features).label, w) : {}
            };
        });
        out[w] = {
            subjects: subjects.length, counts, results,
            rules: { real: addScores(ruleScores), perClass: addPerClass(ruleScores), good: goodBySource(all, rulePrediction), external: external(externals, rulePrediction, w) }
        };
    }
    return out;
}

// ---------- 報告（Markdown） ----------
const pct = s => (s && s.n ? ratio(s.hit, s.n) : '—');
const kind = s => (s && s.n ? ratio(s.kind, s.n) : '—');
const NAMES = { squat: '深蹲', pushup: '伏地挺身', lunge: '弓箭步' };
const KINDS = { good: '做對', near: '差一點點、還算對' };
const EXTERNAL_COLUMNS = {
    squat: [
        ['alex', 'heel', 'ALEX：腳跟離地抓到'], ['alex', 'flatHeel', 'ALEX：腳掌貼地被說腳跟離地'],
        ['zenodo', 'good', 'Zenodo：做對的判成做對'], ['ec3d', 'good', 'EC3D：做對的判成做對']
    ],
    lunge: [['ec3d', 'good', 'EC3D：做對的判成做對'], ['ec3d', 'knee', 'EC3D：膝蓋超過腳尖抓到']],
    pushup: []
};
export function reportLines(compared, { skipped = [] } = {}) {
    const lines = ['# 網站的 AI 加真人資料（Mendeley、MM-Fit）會不會變好', '',
        '猜對種類（做對，還是哪一種錯）的比例。每次留一位（MM-Fit 是一段錄影）當測試，那一位的資料不拿來訓練；做出來的錯誤是用那一位做對的動作改的，從很小到很大，超過我們的標準才算錯。',
        '火柴人是訓練時沒看過的 I、J、K；ALEX-GYM-1、Zenodo、EC3D 只拿來測（用全部的真人訓練）。', ''];
    for (const [w, c] of Object.entries(compared)) {
        const classes = Object.keys(c.counts);
        lines.push('## ' + NAMES[w], '', c.subjects + ' 位、' + classes.map(k => (KINDS[k] || '做出來的' + errorShort(k)) + ' ' + c.counts[k] + ' 下').join('、') + '。', '');
        const ext = EXTERNAL_COLUMNS[w].filter(([key]) => c.rules.external[key]);
        // 兩份資料都有的（伏地挺身）：做對的再分開寫
        const from = Object.keys(c.rules.good).length > 1 ? Object.keys(c.rules.good) : [];
        const head = ['訓練法', '沒看過的真人：全部', ...classes.map(k => KINDS[k] || errorShort(k) + '（做出來的）'), ...from.map(k => '做對（' + SOURCES[k] + '）'),
            '火柴人 I、J、K', ...ext.map(e => e[2])];
        lines.push('| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|');
        for (const r of c.results) {
            lines.push('| ' + [r.variant.name, kind(r.real), ...classes.map(k => pct(r.perClass[k])), ...from.map(k => pct(r.good[k])), kind(r.synthetic),
                ...ext.map(([key, field]) => pct(r.external[key] && r.external[key][field]))].join(' | ') + ' |');
        }
        lines.push('| ' + ['規則（不用訓練）', kind(c.rules.real), ...classes.map(k => pct(c.rules.perClass[k])), ...from.map(k => pct(c.rules.good[k])), '—',
            ...ext.map(([key, field]) => pct(c.rules.external[key] && c.rules.external[key][field]))].join(' | ') + ' |', '');
    }
    if (skipped.length) lines.push('沒算的檔案：' + skipped.map(s => s.file + '（' + s.why + '）').join('、') + '。', '');
    return lines;
}

// ---------- 另外三份資料（只拿來測：深蹲；EC3D 也有弓箭步） ----------
// ALEX-GYM-1：教練評「腳掌整個貼地」沒做到 → 腳跟離地、做到 → 做對；剛好數到 1 下的
async function alexRows(dir) {
    const { analyzeExercise, EXERCISES: EX } = await import('./alexgym.mjs');
    const res = await analyzeExercise(dir, EX.find(e => e.id === 'squat'));
    if (res.why) throw new Error('ALEX-GYM-1：' + res.why);
    return res.results.filter(r => r.items.length === 1 && (r.labels.heel === 'ok' || r.labels.heel === 'bad'))
        .flatMap(r => datasetRows({ subject: 'alex', workout: 'squat', condition: r.labels.heel === 'bad' ? 'heel' : 'good', name: '' }, r.items));
}
// Zenodo：標準 → 做對；剛好數到 1 下、看角度數的（正面數的那一下沒有特徵）
async function zenodoRows(dir) {
    const { analyzeFolder } = await import('./zenodo-squat.mjs');
    const { results } = await analyzeFolder(dir);
    return results.filter(r => r.info.truth === 'good' && r.items.length === 1 && !r.items[0].front)
        .flatMap(r => datasetRows({ subject: 'zenodo', workout: 'squat', condition: 'good', name: '' }, r.items));
}
// EC3D：深蹲、弓箭步的「正確」→ 做對，弓箭步的「膝蓋超過腳尖」→ knee；剛好數到 1 下的
async function ec3dRows(file) {
    const { analyzeAll } = await import('./ec3d.mjs');
    const data = JSON.parse(await readFile(file, 'utf8'));
    if (!data || !Array.isArray(data.sequences)) throw new Error('EC3D：不是 tools/ec3d-export.py 轉的檔案');
    const { results } = await analyzeAll(data.sequences);
    const truth = r => (r.workout !== 'squat' && r.workout !== 'lunge' ? null : r.label === 1 ? 'good' : r.workout === 'lunge' && r.label === 6 ? 'knee' : null);
    return results.filter(r => truth(r) && r.items.length === 1)
        .flatMap(r => datasetRows({ subject: 'ec3d', workout: r.workout, condition: truth(r), name: '' }, r.items));
}

export async function main(args) {
    const opts = { out: null, alex: null, zenodo: null, ec3d: null, rows: null, mmfit: null };
    const paths = [];
    let yolo = false;
    for (let i = 0; i < args.length; i++) {
        const key = args[i].startsWith('--') ? args[i].slice(2) : null;
        if (key === 'yolo') yolo = true;
        else if (key !== null && Object.prototype.hasOwnProperty.call(opts, key)) opts[key] = args[++i];
        else if (key !== null) opts.bad = true;
        else paths.push(args[i]);
    }
    // 存資料表時一份資料一個檔（出處寫在檔案裡）：Mendeley、MM-Fit 不能一起存；YOLO 量的（--yolo）只存一個檔，兩份的出處都寫
    const sources = paths.length + (opts.mmfit ? 1 : 0);
    if (opts.bad || paths.length > 1 || !sources || (opts.rows && !yolo && sources !== 1) || (yolo && !opts.rows) || Object.values(opts).some(v => v === undefined)) {
        console.error('用法：node tools/real-mix.mjs [Mendeley 錄製檔資料夾] [--mmfit 資料夾,資料夾] [--alex 資料夾] [--zenodo 資料夾] [--ec3d ec3d.json] [--out 報告.md]，'
            + '或 --rows 資料表.json（存訓練用的資料表，一次一份資料；加 --yolo 是 YOLO 量的，兩份一起存）');
        process.exitCode = 1;
        return;
    }
    const parts = [];
    if (paths.length) parts.push(await realRows(paths[0], { yolo }));
    if (opts.mmfit) parts.push(await mmfitRows(opts.mmfit.split(','), { yolo }));
    const real = parts.flatMap(p => p.rows), skipped = parts.flatMap(p => p.skipped);
    if (!real.length) {
        console.error('資料夾裡沒有可以用的錄製檔（Mendeley 的 subject_XXX_squat_good_side_A.json、MM-Fit 的 wXX_lunges_開始的格數_A.json 這種，模型對照頁算的）');
        process.exitCode = 1;
        return;
    }
    if (opts.rows) {
        await writeFile(opts.rows, JSON.stringify(rowsTable(real, [paths.length && ROWS_SOURCE, opts.mmfit && MMFIT_SOURCE].filter(Boolean).join('；'))) + '\n');
        console.log('資料表存到 ' + opts.rows + '（' + real.length + ' 筆）');
        return;
    }
    const externals = {
        alex: opts.alex ? await alexRows(opts.alex) : [],
        zenodo: opts.zenodo ? await zenodoRows(opts.zenodo) : [],
        ec3d: opts.ec3d ? await ec3dRows(opts.ec3d) : []
    };
    // 用到才載入（train.mjs 載入 curve.mjs…，和 ec3d.mjs 互相等，見 train.mjs 的 main）
    const { cartoonRows } = await import('./train.mjs');
    const synTrain = await cartoonRows([...'ABCDEFGH']), synTest = await cartoonRows([...'IJK']);
    const text = reportLines(compareReal({ real, synTrain, synTest, externals }), { skipped }).join('\n') + '\n';
    if (opts.out) {
        await writeFile(opts.out, text);
        console.log('報告存到 ' + opts.out);
    } else {
        process.stdout.write(text);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
