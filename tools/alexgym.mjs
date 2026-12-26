// ALEX-GYM-1（公開資料集，12/9）：45 人的深蹲、弓箭步，手機直拿從側面拍（1080×1920）；作者把每一下取樣 16 格、算好 MediaPipe 的 33 點，
// 每一下有評分表（腳掌整個貼地、屁股低於膝蓋、背打直、後膝接近地面…）→ 網站的算法 → 和評分比
// 資料：A. Hassan, A. Essam, A. Yasser, W. Gomaa, "ALEX-GYM-1: A Novel Dataset and Hybrid 3D Pose Vision Model for Automated Exercise Evaluation", ICINCO 2025
//   https://github.com/AhmedYasserrr/ALEX-GYM-1 （README 的雲端硬碟連結）
// 作者沒寫授權條款：只拿來算網站準不準，原始資料不放進 repo（.gitignore 的 datasets/）；怎麼做、結果、限制見 docs/alexgym.md
// 用法（在專案資料夾）：
//   node tools/alexgym.mjs 資料夾 [--squat-seconds 2] [--lunge-seconds 4] [--author] [--out 報告.md]
//   資料夾裡：lat_pose_squat.json、lat_pose_lunges.json（作者算好的側面骨架）、squat.xlsx、lunges.xlsx（評分表）、
//     own_pose_squat.json、own_pose_lunges.json（12/23 起：網站的 MediaPipe 從作者的影格重算的，有可信度；怎麼做見 docs/alexgym.md）
//   有 own_pose 的檔就用它：考的是網站自己的 AI；--author 用作者算好的
//     12/23 以前只有作者的骨架：同一批影格，腳跟離地的誤報 58／205（28%），網站自己的 AI 只有 15／239（6%）
import { readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeRecording } from '../js/data/replay-core.js';
import { judgeRep, modelSource } from '../js/analysis/ai-judge.js';
import { errorShort, FORM_RULES } from '../js/analysis/form.js';
import { DEPTH_RULE } from '../js/analysis/squat.js';
import { readXlsx } from './xlsx.mjs';
import { spokenErrors } from './spoken.mjs';

// 每個動作：網站的動作、評分表一列是一下還是一段（unit）、檔名、評分表裡要比的欄（欄名的開頭，評分表就是這樣寫的）
//   checks：評分表的一項 ↔ 網站的一條規則；ok 是「有做到」的分數（深蹲每項 1 分、弓箭步 0.5 分），0 是沒做到，其他的值不算
//   depth：評分表裡的深度那一項；yes 是「夠深」的分數
// 評分表其他項目（下背中立、屁股往後推、髖膝一起彎、頭往前看、手有沒有晃…）網站沒有在判，不比
export const EXERCISES = [
    {
        id: 'squat', name: '深蹲', unit: '下', pose: 'lat_pose_squat.json', own: 'own_pose_squat.json', labels: 'squat.xlsx', seconds: 2,
        checks: [{ column: 'Whole Feet Flat On the Floor', name: '腳掌整個貼地', rule: 'heel', ok: '1' }],
        depth: { column: 'Hips are lower than knees level', name: '屁股低於膝蓋', yes: '1' }
    },
    {
        // 弓箭步評分表的一列是一段，通常左右腳各一下（12/9 看骨架：膝蓋彎兩次）
        id: 'lunge', name: '弓箭步', unit: '段', pose: 'lat_pose_lunges.json', own: 'own_pose_lunges.json', labels: 'lunges.xlsx', seconds: 4,
        checks: [{ column: 'Straight back', name: '背打直', rule: 'lean', ok: '0.5' }],
        depth: { column: 'Back knee is just above the floor', name: '後膝接近地面', yes: '0.5' }
    }
];
export const SIZE = { width: 1080, height: 1920 };   // 作者的畫面（側面的影格是 1080×1920，12/9 下載一張看過）
export const FPS = 30;
const PRE_S = 2.5, BACK_S = 0.6, POST_S = 1.5;
const MAX_GAP = 3;           // 取樣格之間連續沒偵測到人超過這麼多格，那一段當作沒看到人
const MAX_SAMPLES = 5000, MAX_FRAMES = 64, POINTS = 33, MAX_BYTES = 200e6;
const VIDEO = /^\d{1,5}$/;

// 骨架檔（JSON）→ { samples: [每一下 16 格（每一格 33 點 [x, y, z]，網站重算的多一個可信度；沒偵測到人是 null）或 null（格式不對）], bad（格式不對的下數） } 或 { why }
// 外面來的檔案可能被改過：每一下、每一格、每個點的形狀和數字都檢查，不對的那一下整個不算（但保留位置，才對得到評分表）
export function parsePose(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        return { why: '不是 JSON' };
    }
    if (!Array.isArray(data) || !data.length || data.length > MAX_SAMPLES) return { why: '要是每一下的陣列（1～' + MAX_SAMPLES + ' 下）' };
    let bad = 0;
    const samples = data.map(sample => {
        const ok = Array.isArray(sample) && sample.length >= 2 && sample.length <= MAX_FRAMES && sample.every(fr => fr === null || (Array.isArray(fr) && fr.length === POINTS
            && fr.every(p => Array.isArray(p) && (p.length === 3 || p.length === 4) && p.every(c => typeof c === 'number' && Number.isFinite(c) && Math.abs(c) <= 10))));
        if (!ok) {
            bad++;
            return null;
        }
        // 33 個點全部是 0：作者那一格沒偵測到人
        return sample.map(fr => (!fr || fr.every(p => p.every(c => c === 0)) ? null : fr));
    });
    return { samples, bad };
}

const lerp = (a, b, t) => a.map((p, i) => p.map((c, j) => c + (b[i][j] - c) * t));
const toRaw = fr => (fr ? fr.map(([x, y, z, visibility = 1]) => ({ x, y, z, visibility })) : null);

// 一下（16 格）→ 網站的錄製檔（重播分析讀的樣子），每秒 30 格：
//   前面 2.5 秒站直不動（第一個看得到人的格子）：網站要先看到站直的 1 秒才有腳跟的基準，深蹲、弓箭步站直約 2 秒會自動校正
//   取樣格之間照時間用直線補（這一下 seconds 秒）；中間連續 MAX_GAP 格以上沒偵測到人，那一段當作沒看到人
//   最後 0.6 秒回到第一格（站直），再停 1.5 秒：作者取樣的段落常常還沒站直就結束，網站要看到站直才算完這一下
// 捷徑：作者沒寫每一下多久：時間用 seconds 估。作者的骨架沒有可信度，都當作 1，看不清楚的點網站不會略過（網站重算的有）
//   每一下只有 16 格，最深的那一刻可能剛好沒取到，量到的深度會比真的淺一點
// 回傳 null：看得到人的格子不到 2 格
export function toRecording(sample, { workout, seconds, width = SIZE.width, height = SIZE.height }) {
    const seen = sample.map((fr, i) => (fr ? i : -1)).filter(i => i >= 0);
    if (seen.length < 2) return null;
    const step = seconds / (sample.length - 1);
    const out = [];
    const first = sample[seen[0]], last = sample[seen[seen.length - 1]];
    for (let i = 0; i < PRE_S * FPS; i++) out.push(first);
    for (let n = 0; n + 1 < seen.length; n++) {
        const a = seen[n], b = seen[n + 1];
        const frames = Math.max(1, Math.round((b - a) * step * FPS));
        for (let f = 0; f < frames; f++) out.push(b - a <= MAX_GAP ? lerp(sample[a], sample[b], f / frames) : f === 0 ? sample[a] : null);
    }
    for (let f = 0; f < BACK_S * FPS; f++) out.push(lerp(last, first, f / (BACK_S * FPS)));
    for (let i = 0; i < POST_S * FPS; i++) out.push(first);
    return {
        meta: { workout, videoWidth: width, videoHeight: height },
        frames: out.map((fr, i) => ({ t: Math.round(i * 1000 / FPS), raw: toRaw(fr), world: null }))
    };
}

// 評分表的欄名 → 第幾欄（欄名的開頭對得上就算；找不到是 -1）
export const columnOf = (header, name) => header.findIndex(h => typeof h === 'string' && h.trim().startsWith(name));

// 一個動作：讀骨架和評分表、每一下丟進網站的算法
// author：用作者算好的骨架；不然有網站重算的（ex.own）就用它
// 回傳 { ex, own（用的是網站重算的）, results: [{ index, video, labels: { 規則: 'ok'|'bad'|null }, depth: true|false|null, items }], skipped: [{ index, why }], videos } 或 { why }
export async function analyzeExercise(dir, ex, { seconds = ex.seconds, width = SIZE.width, height = SIZE.height, author = false } = {}) {
    const files = {};
    const own = !author && await stat(join(dir, ex.own)).then(st => st.isFile(), () => false);
    if (own) ex = { ...ex, pose: ex.own };
    for (const key of ['pose', 'labels']) {
        const path = join(dir, ex[key]);
        let st;
        try {
            st = await stat(path);
        } catch {
            return { why: '沒有 ' + ex[key] };
        }
        if (!st.isFile() || st.size > MAX_BYTES) return { why: ex[key] + ' 不是檔案或太大' };
        files[key] = await readFile(path);
    }
    let rows;
    try {
        rows = readXlsx(files.labels);
    } catch (err) {
        return { why: ex.labels + ' 讀不到：' + err.message };
    }
    const pose = parsePose(files.pose.toString('utf8'));
    if (pose.why) return { why: ex.pose + '：' + pose.why };
    const header = rows[0] || [];
    const data = rows.slice(1).filter(r => r.some(c => c !== ''));
    // 評分表的每一列對骨架檔的每一下（作者的程式照同樣的順序存），數目不一樣就對不起來
    if (data.length !== pose.samples.length) return { why: '評分表 ' + data.length + ' 列、骨架 ' + pose.samples.length + ' 下，對不起來' };
    const videoCol = columnOf(header, 'Num Video Lateral');
    const cols = ex.checks.map(c => columnOf(header, c.column));
    const depthCol = columnOf(header, ex.depth.column);
    if (videoCol < 0 || cols.some(c => c < 0) || depthCol < 0) return { why: ex.labels + ' 缺少要比的欄' };
    const results = [], skipped = [];
    for (let k = 0; k < data.length; k++) {
        const row = data[k], sample = pose.samples[k];
        const video = VIDEO.test(row[videoCol] || '') ? row[videoCol] : null;
        if (!sample) {
            skipped.push({ index: k, why: '骨架的格式不對' });
            continue;
        }
        const rec = toRecording(sample, { workout: ex.id, seconds, width, height });
        if (!rec) {
            skipped.push({ index: k, why: '看得到人的格子不到 2 格' });
            continue;
        }
        const r = await analyzeRecording(rec, width, height, { workout: ex.id });
        const labels = {};
        ex.checks.forEach((c, i) => {
            const v = row[cols[i]];
            labels[c.rule] = v === c.ok ? 'ok' : v === '0' ? 'bad' : null;
        });
        const d = row[depthCol];
        results.push({ index: k, video, labels, depth: d === ex.depth.yes ? true : d === '0' ? false : null, items: r.reps });
    }
    return { ex, own, results, skipped, videos: new Set(results.map(r => r.video).filter(Boolean)).size };
}

// 1. 每一下數到幾下：{ 0: n, 1: n, 2: n, '3+': n }
export function countDist(results) {
    const out = { 0: 0, 1: 0, 2: 0, '3+': 0 };
    for (const r of results) out[r.items.length >= 3 ? '3+' : r.items.length]++;
    return out;
}

// 這一列有沒有看到姿勢：網站數到的裡面至少有一下看角度數的。只數次數的（判成正面，12/14 起）沒有角度、不判斷錯誤，
// 算進來會變成「沒報錯」「不夠深」（12/22 發現：295 列裡有 5 列）
const judged = r => r.items.some(it => !it.front);

// 2. 評分表的一項 ↔ 網站的規則（只看看得到姿勢的那幾列；那一下裡任何一下報了這個錯就算報了）
//   bad：評分「沒做到」幾下、網站抓到幾下；ok：評分「做到」幾下、網站誤報幾下
export function checkRows(set) {
    return set.ex.checks.map(c => {
        const row = { rule: c.rule, name: c.name, bad: 0, caught: 0, ok: 0, false: 0 };
        for (const r of set.results) {
            if (!judged(r) || !r.labels[c.rule]) continue;
            const flagged = r.items.some(it => (it.errors || []).includes(c.rule));
            if (r.labels[c.rule] === 'bad') {
                row.bad++;
                if (flagged) row.caught++;
            } else {
                row.ok++;
                if (flagged) row.false++;
            }
        }
        return row;
    });
}

// 2b. 一整段影片看，網站會不會開口（12/26；同一種錯連續兩下才講，tools/spoken.mjs）：影片裡的每一下照評分表的先後排
//   bad：至少一半的下數「沒做到」的影片；ok：每一下都「做到」的影片；其他的（偶爾一下沒做到）不算
//   spoken 是開口講了這個錯的影片，once 是至少一下記到這個錯的影片（不一定連續，總結和表格看得到）
export function setRows(set) {
    return set.ex.checks.map(c => {
        const videos = new Map();
        for (const r of set.results) {
            if (!judged(r) || !r.labels[c.rule]) continue;
            if (!videos.has(r.video)) videos.set(r.video, { n: 0, bad: 0, items: [] });
            const v = videos.get(r.video);
            v.n++;
            if (r.labels[c.rule] === 'bad') v.bad++;
            v.items.push(...r.items);
        }
        const row = { rule: c.rule, name: c.name, videos: videos.size, bad: { n: 0, spoken: 0, once: 0 }, ok: { n: 0, spoken: 0, once: 0 } };
        for (const v of videos.values()) {
            const side = v.bad === 0 ? row.ok : v.bad * 2 >= v.n ? row.bad : null;
            if (!side) continue;
            side.n++;
            if (spokenErrors(v.items).has(c.rule)) side.spoken++;
            if (v.items.some(it => (it.errors || []).includes(c.rule))) side.once++;
        }
        return row;
    });
}

// 深蹲「腳跟離地」的門檻改成幾 %（只是試算）：每一下的特徵（持續 0.4 秒的最大值）超過門檻，就是規則會報的（js/analysis/features.js：同一個量法）
// 12/23 用網站自己的 AI 重算以後，14% → 12%（js/analysis/form.js 的 HEEL）
export const HEEL_LIMIT = Math.round(FORM_RULES.squat.find(r => r.id === 'heel').why.limit);
export const HEEL_TRIALS = [10, HEEL_LIMIT, 14, 17, 20];
export function heelTrials(set) {
    const list = set.results.filter(r => judged(r) && r.labels.heel);
    const peak = r => Math.max(-Infinity, ...r.items.map(it => (it.features && Number.isFinite(it.features.heel) ? it.features.heel : -Infinity)));
    return HEEL_TRIALS.map(limit => {
        const row = { limit, bad: 0, caught: 0, ok: 0, false: 0 };
        for (const r of list) {
            // 網站現在的門檻：直接看規則報了沒有（特徵四捨五入到小數 1 位，剛好在門檻上的那一下會和規則差一下）
            const flagged = limit === HEEL_LIMIT ? r.items.some(it => (it.errors || []).includes('heel')) : peak(r) > limit;
            if (r.labels.heel === 'bad') {
                row.bad++;
                if (flagged) row.caught++;
            } else {
                row.ok++;
                if (flagged) row.false++;
            }
        }
        return row;
    });
}

// 這一下（網站數到的每一下取最低的）：網站量的最低角度（深蹲：膝蓋；弓箭步：兩腳裡彎得比較少的那一腳）
const lowest = r => Math.min(...r.items.map(it => it.min).filter(Number.isFinite));
// 排好的數字的第幾百分位（取整數）；tools/squat-depth.mjs 也用這個，同一份資料兩份報告才會一樣
export const quantile = (sorted, p) => (sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]) : null);

// 3. 深度：評分「夠深」和「不夠深」的兩群，網站量的最低角度、網站判到位的有幾下
export function depthRows(set) {
    return [true, false].map(deep => {
        const list = set.results.filter(r => judged(r) && r.depth === deep);
        const mins = list.map(lowest).filter(Number.isFinite).sort((a, b) => a - b);
        return {
            deep, n: list.length, p25: quantile(mins, 0.25), median: quantile(mins, 0.5), p75: quantile(mins, 0.75),
            good: list.filter(r => r.items.some(it => it.depth === 'good')).length, mins
        };
    });
}

// 4. 網站現在的 AI 模型：評分表那一項「做到」和「沒做到」的兩群，每一下 AI 說什麼
export function aiRows(set) {
    return set.ex.checks.flatMap(c => ['bad', 'ok'].map(label => {
        const items = set.results.filter(r => r.labels[c.rule] === label).flatMap(r => r.items.filter(it => !it.front));
        const said = new Map();
        for (const it of items) {
            const j = judgeRep(set.ex.id, it);
            const key = j ? j.ai.label : null;
            if (key) said.set(key, (said.get(key) || 0) + 1);
        }
        return { rule: c.rule, name: c.name, label, n: items.length, good: said.get('good') || 0, said };
    }));
}

const pct = (a, n) => (n ? a + '／' + n + '（' + Math.round(a / n * 1000) / 10 + '%）' : '—');
const deg = v => (v === null ? '—' : v + '°');

export function reportLines(sets, { seconds }) {
    const lines = ['# ALEX-GYM-1：網站的規則、AI 模型對教練的評分', ''];
    for (const s of sets) {
        lines.push(s.ex.name + '：' + s.results.length + ' ' + s.ex.unit + '（' + s.videos + ' 段側面影片）'
            + (s.skipped.length ? '，跳過 ' + s.skipped.length + ' ' + s.ex.unit + '（' + [...new Set(s.skipped.map(x => x.why))].join('、') + '）' : '')
            + '；每一' + s.ex.unit + '作者取樣 16 格，照 ' + seconds[s.ex.id] + ' 秒一' + s.ex.unit + '補成每秒 ' + FPS + ' 格。骨架：' + (s.own ? '網站的 MediaPipe 從影格重算的' : '作者算好的') + '。');
    }
    lines.push('', '## 1. 評分表的每一列網站數到幾下', '', '深蹲一列是一下；弓箭步一列是一段，通常左右腳各一下。', '',
        '| 動作 | 評分表的列數 | 數到 0 下 | 1 下 | 2 下 | 3 下以上 |', '|---|---|---|---|---|---|');
    for (const s of sets) {
        const d = countDist(s.results);
        lines.push('| ' + s.ex.name + ' | ' + s.results.length + ' ' + s.ex.unit + ' | ' + d[0] + ' | ' + d[1] + ' | ' + d[2] + ' | ' + d['3+'] + ' |');
    }
    lines.push('', '## 2. 評分表 ↔ 網站的規則（看得到姿勢的那幾列；一段裡任何一下報了就算報了）', '',
        '| 動作 | 評分表 | 網站的規則 | 評分「沒做到」：網站抓到 | 評分「做到」：網站誤報 |', '|---|---|---|---|---|');
    for (const s of sets) {
        for (const r of checkRows(s)) lines.push('| ' + s.ex.name + ' | ' + r.name + ' | ' + errorShort(r.rule) + ' | ' + pct(r.caught, r.bad) + ' | ' + pct(r.false, r.ok) + ' |');
    }
    lines.push('', '### 一整段影片看：網站會不會開口（同一種錯連續兩下才講）', '',
        '| 動作 | 評分表 | 影片 | 至少一半「沒做到」：網站開口 | 至少一下記到 | 每一下都「做到」：網站開口（講錯） | 至少一下記到 |', '|---|---|---|---|---|---|---|');
    for (const s of sets) {
        for (const r of setRows(s)) {
            lines.push('| ' + s.ex.name + ' | ' + r.name + ' | ' + r.videos + ' 段 | ' + pct(r.bad.spoken, r.bad.n) + ' | ' + pct(r.bad.once, r.bad.n)
                + ' | ' + pct(r.ok.spoken, r.ok.n) + ' | ' + pct(r.ok.once, r.ok.n) + ' |');
        }
    }
    const squatSet = sets.find(s => s.ex.id === 'squat');
    if (squatSet) {
        lines.push('', '### 深蹲「腳跟離地」的門檻改成幾 % 會怎樣（只是試算，網站現在 ' + HEEL_LIMIT + '%）', '',
            '| 腳跟離地的門檻 | 評分「腳掌沒貼地」：網站抓到 | 評分「腳掌貼地」：網站誤報 |', '|---|---|---|');
        for (const t of heelTrials(squatSet)) lines.push('| ' + t.limit + '%' + (t.limit === HEEL_LIMIT ? '（現在）' : '') + ' | ' + pct(t.caught, t.bad) + ' | ' + pct(t.false, t.ok) + ' |');
    }
    lines.push('', '## 3. 深度（網站量的最低角度）', '', '角度：深蹲量膝蓋；弓箭步量兩腳裡彎得比較少的那一腳（和網站計次一樣）。到位：深蹲看' + DEPTH_RULE + '（門檻怎麼訂的：tools/squat-depth.mjs、docs/standards.md）。', '',
        '| 動作 | 評分表 | 列數 | 最低角度（四分之一／中位數／四分之三） | 網站判到位 |', '|---|---|---|---|---|');
    for (const s of sets) {
        for (const r of depthRows(s)) {
            lines.push('| ' + s.ex.name + ' | ' + s.ex.depth.name + '：' + (r.deep ? '有' : '沒有') + ' | ' + r.n + ' ' + s.ex.unit + ' | ' + deg(r.p25) + '／' + deg(r.median) + '／' + deg(r.p75)
                + ' | ' + pct(r.good, r.n) + ' |');
        }
    }
    lines.push('', '## 4. 網站現在的 AI 模型', '', ...sets.map(s => '- ' + s.ex.name + '：' + modelSource(s.ex.id).replace(/^示範：/, '') + '。'), '', '這一段的下數是網站數到的每一下（弓箭步一段常常有兩下）。', '',
        '| 動作 | 評分表 | 下數 | AI 說做對 | AI 說的錯 |', '|---|---|---|---|---|');
    for (const s of sets) {
        for (const r of aiRows(s)) {
            const errs = [...r.said].filter(([k]) => k !== 'good').map(([k, v]) => errorShort(k) + ' ' + v).join('、') || '—';
            lines.push('| ' + s.ex.name + ' | ' + r.name + '：' + (r.label === 'ok' ? '做到' : '沒做到') + ' | ' + r.n + ' | ' + pct(r.good, r.n) + ' | ' + errs + ' |');
        }
    }
    return lines;
}

const positive = v => Number.isFinite(v) && v > 0 && v <= 30;
export async function main(args) {
    let out = null;
    const seconds = Object.fromEntries(EXERCISES.map(e => [e.id, e.seconds]));
    const paths = [];
    let author = false;
    for (let i = 0; i < args.length; i++) {
        const flag = /^--(squat|lunge)-seconds$/.exec(args[i]);
        if (flag) {
            const v = Number(args[++i]);
            if (!positive(v)) {
                console.error('秒數要是 0～30 的數字');
                process.exitCode = 1;
                return;
            }
            seconds[flag[1]] = v;
        } else if (args[i] === '--out') {
            out = args[++i];
        } else if (args[i] === '--author') {
            author = true;
        } else {
            paths.push(args[i]);
        }
    }
    if (paths.length !== 1 || out === undefined) {
        console.error('用法：node tools/alexgym.mjs 資料夾 [--squat-seconds 2] [--lunge-seconds 4] [--author] [--out 報告.md]（資料怎麼下載見 docs/alexgym.md）');
        process.exitCode = 1;
        return;
    }
    const sets = [];
    for (const ex of EXERCISES) {
        const s = await analyzeExercise(paths[0], ex, { seconds: seconds[ex.id], author });
        if (s.why) console.error(ex.name + '：' + s.why);
        else sets.push(s);
    }
    if (!sets.length) {
        process.exitCode = 1;
        return;
    }
    const text = reportLines(sets, { seconds }).join('\n') + '\n';
    if (out) {
        await writeFile(out, text);
        console.log('報告存到 ' + out);
    } else {
        process.stdout.write(text);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
