// MM-Fit（公開資料集，12/9）：真人健身影片裡的伏地挺身、深蹲、弓箭步（鏡頭在房間前面：有側面、斜側面，也有從前面拍的）→ 模型對照頁算的錄製檔（MediaPipe lite、YOLO26n）→ 數次數、錯誤、深度
// 資料：Strömbäck, Huang, Radu, "MM-Fit: Multimodal Deep Learning for Automatic Exercise Logging Across Sensing Devices", IMWUT 2020
//   影片：https://zenodo.org/records/7672767（CC BY 4.0）；每一組做幾下：https://mmfit.github.io 的 mm-fit.zip 裡的 wXX_labels.csv
// 原始資料、影片、錄製檔都不放進 repo（.gitignore 的 datasets/）；怎麼做、結果、限制見 docs/mmfit.md
// 用法（在專案資料夾）：
//   node tools/mmfit.mjs 標註資料夾 錄製檔資料夾 [--exercise pushups|squats|lunges] [--out 報告.md]
//   標註資料夾：wXX_labels.csv；錄製檔：wXX_<動作>_<這一組開始的格數>_A.json（模型 A）、_B.json（模型 B），模型對照頁下載的
// 報告：數次數（照拍攝角度分）→ 選門檻用的錄影、沒看過的錄影分開看 → 試算（伏地挺身：以前只看手肘；深蹲、弓箭步：正面看屁股的高度）→ 每一下報的錯 → 網站現在的 AI 模型 → 深度 → 每一組
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRecording, analyzeRecording, needsFrameSize, ANGLE_KEYS, VIEW_CODES } from '../js/data/replay-core.js';
import { keyOfFile, profileOf, hasFeet } from '../js/ai/models.js';
import { judgeRep, modelSource } from '../js/analysis/ai-judge.js';
import { errorShort, unjudgedRules } from '../js/analysis/form.js';
import { WORKOUTS, PUSHUP_CONFIG, LUNGE_CONFIG } from '../js/analysis/workouts.js';
import { RepCounter } from '../js/analysis/reps.js';
import { DEPTH_RULE } from '../js/analysis/squat.js';
import { VIEW_NAMES } from '../js/analysis/view.js';
import { HIP_RULES, hipHeights, hipCount } from './hip-count.mjs';

// 標註裡的 10 種動作（MM-Fit 的名字）：只認得這些，其他的整份不讀
export const EXERCISES = ['squats', 'lunges', 'pushups', 'bicep_curls', 'situps', 'tricep_extensions', 'dumbbell_rows', 'jumping_jacks',
    'dumbbell_shoulder_press', 'lateral_shoulder_raises'];
const LABEL_FILE = /^(w\d{2})_labels\.csv$/;
const REC_FILE = /^(w\d{2})_(pushups|squats|lunges)_(\d{1,7})_([AB])\.json$/;
// 網站有的三個動作：MM-Fit 的名字 → 網站的動作、名字、深度的門檻（到位）、量的是什麼
export const TARGETS = {
    pushups: { workout: 'pushup', name: '伏地挺身', standard: PUSHUP_CONFIG.good + '° 以下', joint: 'ELBOW', jointName: '手肘' },
    squats: { workout: 'squat', name: '深蹲', standard: DEPTH_RULE, joint: 'KNEE', jointName: '膝蓋' },
    lunges: { workout: 'lunge', name: '弓箭步', standard: LUNGE_CONFIG.good + '° 以下', joint: 'KNEE', jointName: '膝蓋' }
};
export const isTarget = x => Object.prototype.hasOwnProperty.call(TARGETS, x);
export const SIDES = ['A', 'B'];
const MAX_BYTES = 50e6;      // 錄製檔最大 50 MB（一組約 800 格，MediaPipe 約 1.5 MB）

// 一個標註檔 → { rows: [{ start, end, reps, exercise }] } 或 { why }
// 每一行：開始的格數,結束的格數,下數,動作（影片每秒 30 格）；外面來的檔案可能被改過，數字和動作都比對過才收
export function parseLabels(text) {
    if (typeof text !== 'string') return { why: '不是文字檔' };
    const rows = [];
    for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
        if (!line.trim()) continue;
        const c = line.split(',');
        if (c.length !== 4 || !c.slice(0, 3).every(x => /^\d{1,7}$/.test(x)) || !EXERCISES.includes(c[3])) {
            return { why: '每一行要是「開始的格數,結束的格數,下數,動作」' };
        }
        const [start, end, reps] = c.slice(0, 3).map(Number);
        if (end <= start || reps > 100) return { why: '格數或下數不對' };
        rows.push({ start, end, reps, exercise: c[3] });
    }
    if (!rows.length || rows.length > 500) return { why: '沒有標註，或超過 500 行' };
    return { rows };
}

// 跪姿（膝蓋著地、腳翹起來）還是標準（腳伸直）：看得到人的格子裡，膝蓋角度的中位數（每一格取比較直的那一腳）
// 12/9 MM-Fit 65 組（MediaPipe）：跪姿 3 組 71～75°、標準 62 組 150° 以上（YOLO 量的跪姿 81～85°）；130° 在中間
// 捷徑：一整組只分一種姿勢。同一組裡換姿勢（例如累了改跪姿）分不出來；網站要支援跪姿時要改成每一下看
export const KNEELING_BELOW = 130;
export function kneeMedian(result) {
    const A = ANGLE_KEYS.length, left = ANGLE_KEYS.indexOf('LEFT_KNEE'), right = ANGLE_KEYS.indexOf('RIGHT_KNEE');
    const knees = [];
    for (let i = 0; i < result.n; i++) {
        const v = [result.angles[i * A + left], result.angles[i * A + right]].filter(Number.isFinite);
        if (v.length) knees.push(Math.max(...v));
    }
    if (!knees.length) return null;
    knees.sort((a, b) => a - b);
    return knees[knees.length >> 1];
}
export const postureOf = knee => (knee === null ? null : knee < KNEELING_BELOW ? 'kneel' : 'full');
export const POSTURE_NAMES = { kneel: '跪姿', full: '標準' };

// 拍攝角度：看得到人的格子裡，網站判斷成側面、斜側面、正面的哪一種最多
//（和網站一樣：深蹲、弓箭步 12/14 起正面看屁股數；伏地挺身 12/22 起不管哪個方向都看肩膀離手的高度，見 js/analysis/front-count.js、press-count.js）
// MM-Fit 的鏡頭放在房間前面，每一組人趴的方向不一樣，有的從頭那一側斜斜地拍（12/9 看過畫面）
export const VIEWS = ['side', 'oblique', 'front'];
export function mainView(result) {
    const count = { side: 0, oblique: 0, front: 0 };
    for (let i = 0; i < result.n; i++) {
        const v = VIEW_CODES[result.view[i]];
        if (result.present[i] && VIEWS.includes(v)) count[v]++;
    }
    let best = null;
    for (const v of VIEWS) if (count[v] && (best === null || count[v] > count[best])) best = v;
    return best;
}

// 看不到計次的關節：看得到人的格子裡，左右兩邊的角度都算不出來（點的可信度不夠）的比例；網站計次的角度這時是空的
// joint：伏地挺身看手肘（ELBOW），深蹲、弓箭步看膝蓋（KNEE）
export function unseenShare(result, joint = 'ELBOW') {
    const A = ANGLE_KEYS.length, left = ANGLE_KEYS.indexOf('LEFT_' + joint), right = ANGLE_KEYS.indexOf('RIGHT_' + joint);
    let present = 0, unseen = 0;
    for (let i = 0; i < result.n; i++) {
        if (!result.present[i]) continue;
        present++;
        if (!Number.isFinite(result.angles[i * A + left]) && !Number.isFinite(result.angles[i * A + right])) unseen++;
    }
    return present ? unseen / present : null;
}

// 正面也數（12/9 試算、12/14 網站打開）：看屁股的高度（試算是 tools/hip-count.mjs 整組算完才數，網站是邊做邊數），
// MM-Fit 的深蹲全部、弓箭步大多是正面拍的
// 門檻是用這 9 段選的（HIP_PICKED；伏地挺身看肩膀的門檻 12/22 也是用這 9 段），報告把選門檻用的段和選的時候沒看過的段分開列
export const HIP_PICKED = ['w00', 'w01', 'w02', 'w03', 'w04', 'w05', 'w06', 'w07', 'w08'];
const hipRule = exercise => (Object.prototype.hasOwnProperty.call(HIP_RULES, TARGETS[exercise].workout) ? HIP_RULES[TARGETS[exercise].workout] : null);

// 一個錄製檔 → { model（js/ai/models.js 的代號，不認得的是空字串）, items（網站算到的每一下）, knee, view（拍攝角度）, unseen（看不到手肘的比例）,
//   hip（深蹲、弓箭步：看屁股的高度數到幾下，量不到是 null；伏地挺身沒有） } 或 { why }
// 檔案先用網站的 parseRecording 檢查（和重播分析同一套），不是那個動作、沒記畫面大小的不算
export async function analyzeFile(text, exercise = 'pushups') {
    const target = TARGETS[exercise];
    let parsed;
    try {
        parsed = parseRecording(text);
    } catch {
        return { why: '不是網站的錄製檔' };
    }
    const meta = parsed.meta;
    if (meta.workout !== target.workout) return { why: '不是' + target.name + '的錄製檔' };
    if (needsFrameSize(meta)) return { why: '檔案沒有記錄畫面大小' };
    const r = await analyzeRecording(parsed, meta.videoWidth, meta.videoHeight, { workout: target.workout });
    const out = { model: keyOfFile(meta.model), items: r.reps, knee: kneeMedian(r), view: mainView(r), unseen: unseenShare(r, target.joint) };
    const rule = hipRule(exercise);
    if (rule) out.hip = hipCount(hipHeights(parsed.frames), rule);
    return out;
}

// 對照：以前（12/22 之前）只看手肘的數法，「伸直」的門檻是 up 度；暫時換掉、算完一定改回來
// 網站每次開始計次才建立計次器（tracker.js），所以算的期間換掉就會用舊的數法；只用在這個工具，不改網站
// 12/9 MM-Fit 側面拍的組，很多人伸直時畫面上的手肘只有 135～148°，沒到 150° 就一下都不算（見 docs/mmfit.md）
//   12/22 網站從 150° 改成 140°，同一天再加上看肩膀的高度（js/analysis/pushup.js），手肘沒伸直也數得到；這張表留著看差多少
export const UP_TRIALS = [150, 145, 140, 135, 130];
export async function elbowOnly(up, fn) {
    if (!Number.isFinite(up) || up <= PUSHUP_CONFIG.down || up > 180) throw new Error('伸直的門檻要在 ' + PUSHUP_CONFIG.down + '° 和 180° 之間');
    const before = WORKOUTS.pushup.create;
    WORKOUTS.pushup.create = () => new RepCounter({ ...PUSHUP_CONFIG, up, front: undefined });
    try {
        return await fn();
    } finally {
        WORKOUTS.pushup.create = before;
    }
}

// 標註資料夾＋錄製檔資料夾 → { sets: [{ session, start, end, truth, posture, sides: { A, B } }], skipped: [{ file, why }] }
// 每一組找 wXX_<動作>_<start>_A.json、_B.json；伏地挺身的跪姿或標準看模型 A 量的膝蓋，沒有 A 才看 B（深蹲、弓箭步不分，posture 是 null）
// 別的動作的錄製檔不看（同一個資料夾可以放三個動作）
export async function collect(labelDir, recDir, exercise = 'pushups') {
    if (!isTarget(exercise)) throw new Error('動作要是 ' + Object.keys(TARGETS).join('、'));
    const sets = [], skipped = [];
    const recNames = new Set((await readdir(recDir)).filter(n => n.endsWith('.json')));
    const used = new Set();
    for (const file of (await readdir(labelDir)).sort()) {
        const m = LABEL_FILE.exec(file);
        if (!m) continue;
        const labels = parseLabels(await readFile(join(labelDir, file), 'utf8'));
        if (labels.why) {
            skipped.push({ file, why: labels.why });
            continue;
        }
        for (const row of labels.rows.filter(r => r.exercise === exercise)) {
            const sides = {};
            for (const side of SIDES) {
                const name = m[1] + '_' + exercise + '_' + row.start + '_' + side + '.json';
                if (!recNames.has(name)) continue;
                used.add(name);
                const path = join(recDir, name);
                const st = await stat(path);
                if (!st.isFile() || st.size > MAX_BYTES) {
                    skipped.push({ file: name, why: '不是檔案或太大' });
                    continue;
                }
                const r = await analyzeFile(await readFile(path, 'utf8'), exercise);
                if (r.why) skipped.push({ file: name, why: r.why });
                else sides[side] = r;
            }
            if (!Object.keys(sides).length) continue;
            const knee = sides.A ? sides.A.knee : sides.B.knee;
            sets.push({ session: m[1], start: row.start, end: row.end, truth: row.reps, posture: exercise === 'pushups' ? postureOf(knee) : null, knee, sides });
        }
    }
    for (const name of recNames) {
        if (used.has(name)) continue;
        const f = REC_FILE.exec(name);
        if (f && f[2] !== exercise) continue;
        skipped.push({ file: name, why: f ? '對不到標註裡的' + TARGETS[exercise].name : '檔名不對' });
    }
    return { sets, skipped };
}

const modelName = key => (key ? profileOf(key).label : 'MediaPipe（檔案沒寫模型）');
// 每個模型位置（A、B）用的是哪個模型：照檔案裡寫的，第一個看到的
export function sideModels(sets) {
    const out = {};
    for (const side of SIDES) {
        const s = sets.find(x => x.sides[side]);
        if (s) out[side] = s.sides[side].model;
    }
    return out;
}

// 1. 數次數：每個模型、每種拍攝角度（那個模型自己判斷的），幾組、剛好、差 1 下、差 2 下以上，標註和數到的總下數
export function countRows(sets) {
    const rows = [];
    for (const side of SIDES) {
        for (const view of [...VIEWS, null]) {
            const list = sets.filter(s => s.sides[side] && (view === null || s.sides[side].view === view));
            if (!list.length) continue;
            const diff = list.map(s => s.sides[side].items.length - s.truth);
            rows.push({
                side, view, n: list.length, exact: diff.filter(d => d === 0).length, off1: diff.filter(d => Math.abs(d) === 1).length,
                off2: diff.filter(d => Math.abs(d) >= 2).length, truth: list.reduce((a, s) => a + s.truth, 0),
                counted: list.reduce((a, s) => a + s.sides[side].items.length, 0)
            });
        }
    }
    return rows;
}

// 正面也數：每個模型，網站（12/14 起正面也數，邊做邊數）、試算看屁股的高度（全部、選門檻用的段、沒看過的段）；量不到（null）當作數到 0 下
const tally = (list, count) => {
    const diff = list.map(s => count(s) - s.truth);
    return { n: list.length, exact: diff.filter(d => d === 0).length, off1: diff.filter(d => Math.abs(d) === 1).length,
        off2: diff.filter(d => Math.abs(d) >= 2).length, truth: list.reduce((a, s) => a + s.truth, 0), counted: list.reduce((a, s) => a + count(s), 0) };
};
export function hipRows(sets) {
    const rows = [];
    for (const side of SIDES) {
        const list = sets.filter(s => s.sides[side]);
        if (!list.length) continue;
        const hip = s => s.sides[side].hip || 0;
        const picked = list.filter(s => HIP_PICKED.includes(s.session)), unseen = list.filter(s => !HIP_PICKED.includes(s.session));
        rows.push({ side, how: '網站（正面也數，邊做邊數）', ...tally(list, s => s.sides[side].items.length) });
        rows.push({ side, how: '試算：屁股的高度（每一組都用）', ...tally(list, hip) });
        if (picked.length && unseen.length) {
            rows.push({ side, how: '試算：選門檻用的 ' + HIP_PICKED[0] + '～' + HIP_PICKED[HIP_PICKED.length - 1], ...tally(picked, hip) });
            rows.push({ side, how: '試算：選門檻時沒看過的', ...tally(unseen, hip) });
        }
    }
    return rows;
}

// 選門檻用的錄影、選的時候沒看過的錄影，網站各數對幾組（只有一種的時候不用分）
export function pickedRows(sets) {
    const rows = [];
    for (const side of SIDES) {
        const list = sets.filter(s => s.sides[side]);
        const picked = list.filter(s => HIP_PICKED.includes(s.session)), unseen = list.filter(s => !HIP_PICKED.includes(s.session));
        if (!picked.length || !unseen.length) continue;
        rows.push({ side, which: '選門檻用的 ' + HIP_PICKED[0] + '～' + HIP_PICKED[HIP_PICKED.length - 1], ...tally(picked, s => s.sides[side].items.length) });
        rows.push({ side, which: '選門檻時沒看過的', ...tally(unseen, s => s.sides[side].items.length) });
    }
    return rows;
}

// 只看手肘的對照：trials = [{ up, sets }]（每個門檻算一次）；只看以前會數的組（那個模型判斷成側面、斜側面）
export function trialRows(trials) {
    const rows = [];
    for (const { up, sets } of trials) {
        for (const side of SIDES) {
            const list = sets.filter(s => s.sides[side] && ['side', 'oblique'].includes(s.sides[side].view));
            if (!list.length) continue;
            const diff = list.map(s => s.sides[side].items.length - s.truth);
            rows.push({
                up, side, n: list.length, exact: diff.filter(d => d === 0).length, under: diff.filter(d => d < 0).length, over: diff.filter(d => d > 0).length,
                truth: list.reduce((a, s) => a + s.truth, 0), counted: list.reduce((a, s) => a + s.sides[side].items.length, 0)
            });
        }
    }
    return rows;
}

// 2～4. 每一下：報的錯、網站現在的 AI 模型怎麼判、最低的角度（四捨五入，和網站運動中的提示一樣）
// 伏地挺身分跪姿、標準；深蹲、弓箭步不分（posture 是 null）
export function repRows(sets, exercise = 'pushups') {
    const rows = [];
    for (const side of SIDES) {
        for (const posture of exercise === 'pushups' ? ['kneel', 'full'] : [null]) {
            const all = sets.filter(s => s.sides[side] && s.posture === posture).flatMap(s => s.sides[side].items);
            if (!all.length) continue;
            // 只數次數的那幾下（12/14 起的正面、12/22 起伏地挺身看不到手肘時）：沒判斷錯誤、AI 不判、沒有角度，下面只算看角度數的
            const items = all.filter(it => !it.front);
            const errors = new Map();
            let clean = 0, aiGood = 0, aiN = 0;
            for (const it of items) {
                const list = it.errors || [];
                if (!list.length) clean++;
                for (const e of list) errors.set(e, (errors.get(e) || 0) + 1);
                const j = judgeRep(TARGETS[exercise].workout, it);
                if (j) {
                    aiN++;
                    if (j.ai.label === 'good') aiGood++;
                }
            }
            const mins = items.map(it => it.min).filter(Number.isFinite).map(Math.round).sort((a, b) => a - b);
            const depth = { good: 0, close: 0, shallow: 0 };
            for (const it of items) if (Object.prototype.hasOwnProperty.call(depth, it.depth)) depth[it.depth]++;
            rows.push({ side, posture, n: items.length, front: all.length - items.length, clean, errors, aiGood, aiN, depth, median: mins.length ? mins[mins.length >> 1] : null });
        }
    }
    return rows;
}

const pct = (a, n) => (n ? a + '／' + n + '（' + Math.round(a / n * 1000) / 10 + '%）' : '—');
const errorText = errors => (errors.size ? [...errors].map(([e, c]) => errorShort(e) + ' ' + c).join('、') : '—');
const postureText = p => (p ? POSTURE_NAMES[p] : '看不出來');
const postureCell = p => (p ? POSTURE_NAMES[p] : '全部');
const viewText = v => (v ? VIEW_NAMES[v] : '看不出來');
const percent = x => (x === null ? '—' : Math.round(x * 100) + '%');

export function reportLines({ sets, skipped, trials = [], exercise = 'pushups' }) {
    const target = TARGETS[exercise], pushups = exercise === 'pushups';
    const models = sideModels(sets);
    const lines = ['# MM-Fit 真人的' + target.name + '：網站數得準不準、會不會報錯', ''];
    // 段落的編號照真的有的段落排（只有伏地挺身有「伸直的門檻」那一段）
    let no = 0;
    const head = title => '## ' + (++no) + '. ' + title;
    const who = side => side + ' ' + modelName(models[side]);
    const sessions = new Set(sets.map(s => s.session));
    const kneel = sets.filter(s => s.posture === 'kneel').length;
    lines.push(target.name + ' ' + sets.length + ' 組（' + sessions.size + ' 段錄影'
        + (pushups ? '；跪姿 ' + kneel + ' 組、標準 ' + sets.filter(s => s.posture === 'full').length + ' 組' : '') + '）、標註共 '
        + sets.reduce((a, s) => a + s.truth, 0) + ' 下'
        + (skipped.length ? '；跳過 ' + skipped.length + ' 個（' + [...new Set(skipped.map(s => s.why))].join('、') + '）' : ''));
    lines.push('', '模型：' + SIDES.filter(s => s in models).map(s => s + ' ' + modelName(models[s])).join('、') + '（模型對照頁算的，每秒 30 格）。'
        + '拍攝角度照每個模型自己判斷的（和網站一樣：' + (hipRule(exercise) ? '側面、斜側面看角度數，正面看屁股、只數次數，12/14 起' : '側面、斜側面看手肘的角度數，正面、看不到手肘時看肩膀離手多高、只數次數，12/22 起') + '）。'
        + (pushups ? '跪姿還是標準看膝蓋角度（中位數小於 ' + KNEELING_BELOW + '° 是跪姿）。' : ''), '');

    lines.push(head('數次數（每一組和標註比）'), '', '| 模型 | 拍攝角度 | 組數 | 剛好 | 差 1 下 | 差 2 下以上 | 標註的下數 | 網站數到 |', '|---|---|---|---|---|---|---|---|');
    for (const r of countRows(sets)) {
        const view = r.view === null ? '全部' : r.view === 'front' ? '正面（只數次數）' : VIEW_NAMES[r.view];
        lines.push('| ' + r.side + ' ' + modelName(models[r.side]) + ' | ' + view + ' | ' + r.n + ' | ' + pct(r.exact, r.n)
            + ' | ' + r.off1 + ' | ' + r.off2 + ' | ' + r.truth + ' | ' + r.counted + ' |');
    }

    const split = pushups ? pickedRows(sets) : [];
    if (split.length) {
        lines.push('', head('選門檻用的錄影、沒看過的錄影'), '',
            '看肩膀的門檻（js/analysis/press-count.js 的 PRESS）是用 ' + HIP_PICKED[0] + '～' + HIP_PICKED[HIP_PICKED.length - 1] + ' 試的，其他錄影是選好才看的。', '',
            '| 模型 | 錄影 | 組數 | 剛好 | 差 1 下 | 差 2 下以上 | 標註的下數 | 網站數到 |', '|---|---|---|---|---|---|---|---|');
        for (const r of split) {
            lines.push('| ' + who(r.side) + ' | ' + r.which + ' | ' + r.n + ' | ' + pct(r.exact, r.n) + ' | ' + r.off1 + ' | ' + r.off2 + ' | ' + r.truth + ' | ' + r.counted + ' |');
        }
    }

    if (trials.length) {
        lines.push('', head('對照：以前只看手肘（側面、斜側面的組）'), '',
            '12/22 起網站也看肩膀離手多高（上面那一段就是），手肘沒有完全伸直、從正面拍都數得到。這一段是只看手肘的數法，「伸直」的門檻換成幾度會怎樣，留著看差多少'
            + '（12/21 以前是 150°，現在的門檻是 ' + PUSHUP_CONFIG.up + '°）。', '',
            '| 伸直的門檻 | 模型 | 組數 | 剛好 | 少算的組 | 多算的組 | 標註的下數 | 數到 |', '|---|---|---|---|---|---|---|---|');
        for (const r of trialRows(trials)) {
            lines.push('| ' + r.up + '°' + (r.up === PUSHUP_CONFIG.up ? '（現在的門檻）' : '') + ' | ' + r.side + ' ' + modelName(models[r.side]) + ' | ' + r.n + ' | ' + pct(r.exact, r.n)
                + ' | ' + r.under + ' | ' + r.over + ' | ' + r.truth + ' | ' + r.counted + ' |');
        }
    }

    const rule = hipRule(exercise);
    if (rule) {
        lines.push('', head('正面也數：網站（邊做邊數）和試算（整組算完）'), '',
            '膝蓋的角度正面拍時量不準，網站正面拍時改看屁股、只數次數（12/14 起；12/22 起看屁股往下多少，js/analysis/front-count.js，邊做邊數）。'
            + '試算是 12/9 的算法，看「屁股離腳踝多高」：站直時當作 1，低於 ' + rule.down + ' 算蹲下、回到 ' + rule.up + ' 以上算一下，整組算完才數（tools/hip-count.mjs）。'
            + '門檻是用 ' + HIP_PICKED[0] + '～' + HIP_PICKED[HIP_PICKED.length - 1] + ' 選的，其他錄影選的時候沒看過。', '',
            '| 模型 | 怎麼數 | 組數 | 剛好 | 差 1 下 | 差 2 下以上 | 標註的下數 | 數到 |', '|---|---|---|---|---|---|---|---|');
        for (const r of hipRows(sets)) {
            lines.push('| ' + who(r.side) + ' | ' + r.how + ' | ' + r.n + ' | ' + pct(r.exact, r.n) + ' | ' + r.off1 + ' | ' + r.off2 + ' | ' + r.truth + ' | ' + r.counted + ' |');
        }
    }

    const reps = repRows(sets, exercise);
    // 一下都沒數到（例如每一組都是正面拍的）：不列空的表格
    const table = (top, line, rows) => (reps.length ? [top, line, ...rows] : ['網站一下都沒數到，沒有這一項。']);
    // 只數次數的那幾下（12/14 起的正面、12/22 起伏地挺身看不到手肘時）另外一欄，不算進「沒報錯」
    lines.push('', head('每一下報的錯'), '', 'MM-Fit 沒有標動作做得對不對（受測者照平常的方式做），所以報的錯不一定是誤報' + (pushups ? '；跪姿 12/14 起看肩、髖、膝是不是一直線（膝蓋著地時肩、髖、腳踝本來就不在一條線上）' : '')
        + '；只數次數的那幾下（正面拍，或看不到' + target.jointName + '）沒判斷錯誤，下面三段都不算。', '',
        ...table('| 模型 | 姿勢 | 看角度數的下數 | 只數次數的 | 沒報錯 | 報的錯 |', '|---|---|---|---|---|---|',
            reps.map(r => '| ' + who(r.side) + ' | ' + postureCell(r.posture) + ' | ' + r.n + ' | ' + r.front + ' | ' + pct(r.clean, r.n) + ' | ' + errorText(r.errors) + ' |')));
    // 沒有腳跟、腳尖的模型（YOLO）判斷不了要看腳的錯（form.js 標 feet 的規則）：寫出來，不然「沒報錯」看起來像真的沒錯
    for (const side of SIDES.filter(s => s in models && reps.some(r => r.side === s))) {
        const blind = unjudgedRules(target.workout, hasFeet(models[side]));
        if (blind.length) lines.push('', who(side) + ' 沒有腳跟、腳尖的點，判斷不了' + blind.map(b => '「' + b + '」').join('') + '：上面的「沒報錯」和下面 AI 說的「做對」都沒有看這一項。');
    }

    // 12/23 起網站的 AI 也用這份的伏地挺身、弓箭步訓練（深蹲都面對鏡頭，沒有姿勢的數字）
    const trained = target.workout !== 'squat';
    lines.push('', head('網站現在的 AI 模型'), '', modelSource(target.workout) + '。',
        ...(trained ? ['', '- 12/23 起網站的 AI 也用這份資料訓練（規則沒報錯的那幾下）：這些人它看過，數字會偏高，不能拿來說 AI 有多準；沒看過的人考幾分見 docs/score.md。'] : []), '',
        ...table('| 模型 | 姿勢 | AI 說做對 |', '|---|---|---|', reps.map(r => '| ' + who(r.side) + ' | ' + postureCell(r.posture) + ' | ' + pct(r.aiGood, r.aiN) + ' |')));

    const deepest = exercise === 'lunges' ? '兩腳裡彎得比較少的膝蓋' : target.jointName;
    lines.push('', head('深度（' + deepest + '最低的角度；網站：' + target.standard + '到位）'), '',
        ...table('| 模型 | 姿勢 | 到位 | 再低一點 | 太淺 | ' + target.jointName + '最低（中位數） |', '|---|---|---|---|---|---|',
            reps.map(r => '| ' + who(r.side) + ' | ' + postureCell(r.posture) + ' | ' + r.depth.good + ' | ' + r.depth.close + ' | ' + r.depth.shallow
                + ' | ' + (r.median === null ? '—' : r.median + '°') + ' |')));

    const used = SIDES.filter(s => s in models);
    const j = target.jointName;
    lines.push('', head('每一組'), '', '看不到' + j + '：看得到人的格子裡，兩邊' + j + '的角度都算不出來的比例' + (pushups ? '（12/22 以前網站這時沒辦法計次，現在看肩膀）' : '（這時網站沒辦法計次）') + '。', '',
        '| 錄影 | 開始的格數 | 姿勢 | 標註 | ' + used.map(s => s + ' 數到（報的錯） | ' + s + ' 拍攝角度 | ' + s + ' 看不到' + j).join(' | ') + ' |',
        '|---|---|---|---|' + used.map(() => '---|---|---|').join(''));
    for (const s of sets) {
        const cells = used.map(x => {
            const r = s.sides[x];
            if (!r) return '— | — | —';
            const errors = new Map();
            for (const it of r.items) for (const e of it.errors || []) errors.set(e, (errors.get(e) || 0) + 1);
            return r.items.length + (errors.size ? '（' + errorText(errors) + '）' : '') + ' | ' + viewText(r.view) + ' | ' + percent(r.unseen);
        });
        lines.push('| ' + s.session + ' | ' + s.start + ' | ' + (pushups ? postureText(s.posture) : '—') + ' | ' + s.truth + ' | ' + cells.join(' | ') + ' |');
    }
    return lines;
}

export async function main(args) {
    let out = null, exercise = 'pushups';
    const paths = [];
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out') out = args[++i];
        else if (args[i] === '--exercise') exercise = args[++i];
        else paths.push(args[i]);
    }
    if (paths.length !== 2 || out === undefined || !isTarget(exercise)) {
        console.error('用法：node tools/mmfit.mjs 標註資料夾 錄製檔資料夾 [--exercise pushups|squats|lunges] [--out 報告.md]（怎麼做錄製檔見 docs/mmfit.md）');
        process.exitCode = 1;
        return;
    }
    let data;
    try {
        data = await collect(paths[0], paths[1], exercise);
    } catch (err) {
        console.error('讀不到資料夾：' + err.message);
        process.exitCode = 1;
        return;
    }
    if (!data.sets.length) {
        console.error('對不到任何一組' + TARGETS[exercise].name + '：' + (data.skipped.map(s => s.file + '（' + s.why + '）').slice(0, 5).join('、') || '資料夾是空的'));
        process.exitCode = 1;
        return;
    }
    // 伏地挺身：只看手肘的數法，每個伸直的門檻都算一次
    const trials = [];
    if (exercise === 'pushups') {
        for (const up of UP_TRIALS) {
            trials.push({ up, sets: (await elbowOnly(up, () => collect(paths[0], paths[1], exercise))).sets });
        }
    }
    const text = reportLines({ ...data, trials, exercise }).join('\n') + '\n';
    if (out) {
        await writeFile(out, text);
        console.log('報告存到 ' + out);
    } else {
        process.stdout.write(text);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
