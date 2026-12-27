// REHAB24-6（公開資料集，12/27）：真人影片＋動作捕捉 → 網站算的角度差幾度、次數、深度判斷對不對、做別的動作會不會亂數
//   資料：Zenodo 13305826（Černek 等人，SISAP 2024），CC BY-NC 4.0（學術、非營利）。10 個人穿動作捕捉衣，16 台動捕攝影機＋2 台同步的影片（每秒 30 格）
//   動捕（身上 41 個標記、算出 26 個關節的 3D 位置）是角度的標準答案，比人工在照片上標準得多
//   只當考題：不訓練、不拿來調門檻（非營利的條件會跟著 AI 模型走，網站是 AGPL-3.0）
//   哪些算進來、怎麼算，都是跑之前寫好的（docs/rehab24.md「怎麼算」）；看過結果才想到的另外寫「事後」
// 用法（在專案資料夾）：
//   1. node tools/rehab24.mjs sets <Segmentation.csv> --out datasets/rehab24/sets.json       要剪哪幾段
//   2. 每一段給網站自己的 AI 看，存成 datasets/rehab24/rec/<組>.json；動捕的關節存成 truth/<影片>.json（test-tools 分支的 rehab_exp/）
//   3. node tools/rehab24.mjs datasets/rehab24 [--out 報告.md]
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRecording, analyzeRecording, ANGLE_KEYS, VIEW_CODES } from '../js/data/replay-core.js';
import { SQUAT_CONFIG } from '../js/analysis/squat.js';
import { LUNGE_CONFIG } from '../js/analysis/workouts.js';
import { depthOf, depthScale } from '../js/analysis/reps.js';
import { errorShort } from '../js/analysis/form.js';
import { judgeRep } from '../js/analysis/ai-judge.js';
import { percentText } from '../js/data/metrics.js';

export const FPS = 30;
export const LEAD = 60, TAIL = 30;   // 一組從第一下前 2 秒開始、最後一下後 1 秒結束，和使用者按開始、做完按結束差不多
export const EXERCISES = {           // 資料的動作編號 → 網站的動作；other：不是網站的動作，看會不會亂數
    1: { name: '手臂外展', workout: null }, 2: { name: '手臂 V-W', workout: null }, 3: { name: '桌邊伏地挺身', workout: 'pushup' },
    4: { name: '抬腿', workout: null }, 5: { name: '弓箭步', workout: 'lunge' }, 6: { name: '深蹲', workout: 'squat' }
};
// 受試者對 17 號攝影機的方向 → 兩台各拍到哪一面（18 號和 17 號垂直）
const FACING = { front: { 17: 'front', 18: 'side' }, 'half-profile': { 17: 'half', 18: 'half' }, profile: { 17: 'side', 18: 'front' } };
export const VIEW_TEXT = { side: '側面', half: '斜 45°', front: '正面' };

// Segmentation.csv → 每一下；欄位不對就說清楚
const COLUMNS = ['video_id', 'exercise_id', 'person_id', 'first_frame', 'last_frame', 'cam17_orientation', 'mocap_erroneous', 'lights_on', 'extra_person_in_cam17', 'extra_person_in_cam18', 'correctness'];
export function parseSegments(text) {
    const [head, ...lines] = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim()).map(l => l.split(';'));
    if (!head || COLUMNS.some(c => !head.includes(c))) throw new Error('這不是 REHAB24-6 的 Segmentation.csv');
    const at = Object.fromEntries(COLUMNS.map(c => [c, head.indexOf(c)]));
    return lines.map((v, i) => {
        const get = c => v[at[c]], r = { video: get('video_id'), exercise: +get('exercise_id'), person: +get('person_id'), first: +get('first_frame'), last: +get('last_frame'),
            facing: get('cam17_orientation'), badMocap: get('mocap_erroneous') !== '0', dark: get('lights_on') === '0', others: { 17: +get('extra_person_in_cam17'), 18: +get('extra_person_in_cam18') }, correct: get('correctness') === '1' };
        if (!/^PM_\d+[ab]?$/.test(r.video) || !Object.hasOwn(EXERCISES, r.exercise) || !Object.hasOwn(FACING, r.facing) || !(r.last > r.first && r.first >= 0)) throw new Error('第 ' + (i + 2) + ' 列看不懂');
        return r;
    });
}

// 一組＝同一支影片、同一個方向連續做的；兩台攝影機各一段
export function setsOf(rows) {
    const videos = new Map(), out = [];
    for (const r of rows) videos.set(r.video, [...(videos.get(r.video) || []), r]);
    for (const [video, list] of videos) {
        const runs = [];
        for (const r of list.sort((a, b) => a.first - b.first)) {
            const last = runs[runs.length - 1];
            if (last && last[0].facing === r.facing) last.push(r);
            else runs.push([r]);
        }
        runs.forEach((reps, i) => {
            const before = runs[i - 1], after = runs[i + 1];
            const from = Math.max(0, reps[0].first - LEAD, before ? before[before.length - 1].last + 1 : 0);
            const to = Math.min(reps[reps.length - 1].last + TAIL, after ? after[0].first - 1 : Infinity);
            for (const camera of [17, 18]) out.push({ name: video + '_' + i + '_c' + camera, video, exercise: reps[0].exercise, person: reps[0].person, camera, view: FACING[reps[0].facing][camera], from, to, reps });
        });
    }
    return out;
}

// ---------- 標準答案：動捕的 3D 關節（公尺，y 朝上） ----------
const LEGS = { LEFT: ['LeftUpLeg', 'LeftLeg', 'LeftFoot'], RIGHT: ['RightUpLeg', 'RightLeg', 'RightFoot'] };
const DEG = 180 / Math.PI, sub = (a, b) => a.map((v, i) => v - b[i]), size = v => Math.hypot(...v);
// 一格 → 兩腳的膝蓋角度、大腿離水平幾度（髖比膝低是負的，和網站的 thighLevel 同一個意思，但是用 3D 算）
export function legAngles(point) {
    return Object.fromEntries(Object.entries(LEGS).map(([side, [hip, knee, ankle]]) => {
        const [h, k, a] = [hip, knee, ankle].map(point), up = sub(h, k), down = sub(a, k);
        const cos = up.reduce((s, v, i) => s + v * down[i], 0) / size(up) / size(down);
        return [side, { knee: Math.acos(Math.max(-1, Math.min(1, cos))) * DEG, thigh: Math.asin(up[1] / size(up)) * DEG }];
    }));
}
// 動捕檔 { joints, frames: [[x, y, z, …]] } → 每一格的 legAngles
export function truthSeries({ joints, frames }) {
    const at = new Map(joints.map((n, i) => [n, i * 3]));
    return frames.map(f => legAngles(n => f.slice(at.get(n), at.get(n) + 3)));
}

// ---------- 一組 ----------
const median = list => { const s = [...list].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
// 網站數到的一下，最低點落在哪一段標註裡（影片的第幾格，含頭含尾）；都不在裡面是 -1
export const labelOf = (rep, set) => { const f = set.from + rep.bottom * FPS; return set.reps.findIndex(r => f >= r.first && f <= r.last); };
const KNEE = side => ANGLE_KEYS.indexOf(side + '_KNEE');
const kneeAt = (result, i, side) => result.angles[i * ANGLE_KEYS.length + KNEE(side)];

// AI 自動辨識猜的（js/analysis/activity.js 的 activitySummary）→ { 動作: 幾秒 }，不確定的不算
const guessed = result => Object.fromEntries(result.activity.list.map(x => [x.label, x.seconds]));

// 一組給網站算（和重播分析同一套）→ { counts（每段標註各數到幾下）, extra（標註以外多數的，第幾格）, view（標註那幾下裡網站看成什麼方向的格子數）, reps（一下對一下比） }
export async function scoreSet(set, recording, truth) {
    const { workout } = EXERCISES[set.exercise], parsed = parseRecording(recording);
    const result = await analyzeRecording(parsed, parsed.meta.videoWidth, parsed.meta.videoHeight, { workout });
    const counts = set.reps.map(() => 0), extra = [], view = { side: 0, oblique: 0, front: 0, none: 0 }, reps = [];
    for (let i = 0; i < result.n; i++) if (set.reps.some(r => set.from + i >= r.first && set.from + i <= r.last)) view[VIEW_CODES[result.view[i]] || 'none']++;
    for (const rep of result.reps) {
        const at = labelOf(rep, set);
        if (at < 0) extra.push(Math.round(set.from + rep.bottom * FPS));
        else counts[at]++;
        const label = set.reps[at], row = { set: set.name, video: set.video, person: set.person, exercise: set.exercise, camera: set.camera, view: set.view, label, front: !!rep.front,
            errors: rep.errors || [], ai: judgeRep(workout, rep)?.ai.label ?? null, depth: rep.depth, min: rep.min, level: rep.level ?? null };
        if (label && !label.badMocap && !rep.front && truth) {
            // 動捕同一段時間、同一條腿、同一條公式的最小值。深蹲：網站在最低點用的那一側；弓箭步：兩腳取比較直的（workouts.js 的 lungeKnee）
            const i = result.t.findIndex(t => Math.abs(t - rep.bottom) < 1e-6), side = Math.abs(kneeAt(result, i, 'LEFT') - rep.min) < 1e-3 ? 'LEFT' : 'RIGHT';
            const series = truth.slice(set.from + Math.round(rep.start * FPS), set.from + Math.round(rep.end * FPS) + 1);
            row.side = side;
            row.trueMin = Math.min(...series.map(f => (workout === 'lunge' ? Math.max(f.LEFT.knee, f.RIGHT.knee) : f[side].knee)));
            if (workout === 'squat') {
                row.trueLevel = Math.min(...series.map(f => f[side].thigh));
                row.trueDepth = depthOf(row.trueLevel, depthScale(SQUAT_CONFIG));
            }
            // 每一格：網站平滑過的膝蓋角度和動捕的；lag 用
            const from = Math.round(rep.start * FPS), to = Math.round(rep.end * FPS);
            row.curve = [];
            for (let j = from; j <= to; j++) {
                const L = kneeAt(result, j, 'LEFT'), R = kneeAt(result, j, 'RIGHT');
                const seen = workout === 'lunge' ? (Number.isFinite(L) && Number.isFinite(R) ? Math.max(L, R) : NaN) : side === 'LEFT' ? L : R;
                if (Number.isFinite(seen)) row.curve.push([set.from + j, seen]);
            }
        }
        reps.push(row);
    }
    return { set, counts, extra, view, reps, activity: guessed(result) };
}

// 不是網站的動作（抬手、抬腿）：四個動作各選一次，數到幾下、計時幾秒；AI 猜在做什麼
export async function scoreOther(o, set, recording) {
    const parsed = parseRecording(recording), counts = { ...o.counts }, activity = { ...o.activity };
    for (const workout of Object.keys(counts)) {
        const r = await analyzeRecording(parsed, parsed.meta.videoWidth, parsed.meta.videoHeight, { workout });
        counts[workout] += workout === 'plank' ? r.reps.reduce((s, h) => s + (h.seconds || 0), 0) : r.reps.length;
        if (workout === 'squat') for (const [k, v] of Object.entries(guessed(r))) activity[k] = (activity[k] || 0) + v;
    }
    return { ...o, reps: o.reps + set.reps.length, counts, activity };
}

// ---------- 合起來 ----------
// 差幾度：幾筆、中位數、平均（絕對值）、九成在幾度以內、固定偏（中位數，正的是網站說得比較大）
export function spread(diffs) {
    if (!diffs.length) return null;
    const abs = diffs.map(Math.abs).sort((a, b) => a - b), n = abs.length;
    return { n, median: median(abs), mean: abs.reduce((a, b) => a + b, 0) / n, p90: abs[Math.min(n - 1, Math.floor(0.9 * n))], within5: abs.filter(v => v <= 5).length / n, within10: abs.filter(v => v <= 10).length / n, bias: median(diffs) };
}
// 95% 範圍：照人重抽（同一個人的好幾下很像，不能當成獨立的）；亂數固定，每次算都一樣
export function range(rows, of, { times = 2000, seed = 24 } = {}) {
    const people = [...new Set(rows.map(r => r.person))], by = new Map(people.map(p => [p, rows.filter(r => r.person === p)]));
    let s = seed;
    const pick = () => people[(s = (s * 16807) % 2147483647) % people.length], out = [];
    for (let i = 0; i < times; i++) { const v = of(people.flatMap(() => by.get(pick()))); if (v !== null && Number.isFinite(v)) out.push(v); }
    out.sort((a, b) => a - b);
    return out.length ? [out[Math.floor(0.025 * out.length)], out[Math.min(out.length - 1, Math.floor(0.975 * out.length))]] : null;
}
// 次數：標註的每一下，剛好數到一下、漏掉、數成兩下以上；標註以外多數的
export function countSummary(scored) {
    const all = scored.flatMap(s => s.counts), exact = all.filter(c => c === 1).length;
    return { sets: scored.length, reps: all.length, exact, missed: all.filter(c => c === 0).length, twice: all.filter(c => c > 1).length, extra: scored.reduce((n, s) => n + s.extra.length, 0),
        setsRight: scored.filter(s => s.counts.every(c => c === 1) && !s.extra.length).length };
}
// 網站的平滑慢幾格：把網站的曲線往前移 k 格，和動捕差最少的那個 k
export function lagOf(rows, truths, max = 15) {
    let best = null;
    for (let k = 0; k <= max; k++) {
        const d = [];
        for (const r of rows) {
            const truth = truths.get(r.video);
            for (const [f, v] of r.curve) { const q = truth[f - k]; if (q) d.push(v - (r.exercise === 5 ? Math.max(q.LEFT.knee, q.RIGHT.knee) : q[r.side].knee)); }
        }
        const now = { frames: k, ...spread(d) };
        if (k === 0) best = { zero: now, best: now };
        else if (now.mean < best.best.mean) best.best = now;
    }
    return best;
}

// 深度判斷：動捕的大腿角度用網站同樣的門檻分級，和網站說的比；far：離門檻 5° 以外的（剛好在邊上的，差 1° 就會不一樣）
const GRADES = ['good', 'close', 'shallow'], EDGES = [SQUAT_CONFIG.level.good, SQUAT_CONFIG.level.close], GRADE_TEXT = { good: '到位', close: '再低一點', shallow: '太淺' };
export function depthSummary(rows) {
    const sum = list => ({ n: list.length, same: list.filter(r => r.depth === r.trueDepth).length, two: list.filter(r => Math.abs(GRADES.indexOf(r.depth) - GRADES.indexOf(r.trueDepth)) === 2).length });
    const list = rows.filter(r => r.trueDepth), table = GRADES.map(t => GRADES.map(s => list.filter(r => r.trueDepth === t && r.depth === s).length));
    return { all: sum(list), far: sum(list.filter(r => EDGES.every(e => Math.abs(r.trueLevel - e) > 5))), table };
}
// 對和錯（資料只標對錯，沒寫錯在哪裡）：said 是網站算不算「說有錯」
export function judgeSummary(rows, said) {
    const list = rows.filter(r => r.label), n = (correct, flag) => list.filter(r => r.label.correct === correct && said(r) === flag).length;
    return { tp: n(false, true), fn: n(false, false), fp: n(true, true), tn: n(true, false) };
}

const deg = x => (Math.round(x * 10) / 10).toFixed(1) + '°', signed = x => (x >= 0 ? '+' : '−') + deg(Math.abs(x)), line = cells => '| ' + cells.join(' | ') + ' |', head = names => [line(names), line(names.map(() => '---'))];
const span = r => (r ? r.map(deg).join('～') : '—');
// scored：每一組 scoreSet 的結果；truths：影片 → 動捕每一格的角度；others：不是網站的動作，各選四個動作跑的結果
export function reportLines(scored, truths, others = []) {
    const out = ['# REHAB24-6：網站和動作捕捉比', ''], of = (exercise, view) => scored.filter(s => s.set.exercise === exercise && s.set.view === view), name = e => EXERCISES[e].name;
    out.push('## 次數', '', ...head(['動作', '拍攝方向', '幾組', '標註幾下', '剛好數到', '漏掉', '數成兩下', '另外多數', '整組全對']));
    for (const e of [6, 5, 3]) for (const v of ['side', 'half', 'front']) {
        const c = countSummary(of(e, v));
        if (c.sets) out.push(line([name(e), VIEW_TEXT[v], c.sets, c.reps, c.exact + '（' + percentText(c.exact / c.reps) + '）', c.missed, c.twice, c.extra, c.setsRight]));
    }
    const side = scored.filter(s => s.set.view === 'side' && s.set.camera === 18), rows = side.flatMap(s => s.reps).filter(r => r.trueMin !== undefined);
    const crowd = r => r.label.others[r.camera] >= 2;
    out.push('', '## 角度（側面，每一下最低的時候；差幾度＝網站－動捕）', '', ...head(['', '幾下', '中位數（95% 範圍）', '平均（95% 範圍）', '九成在', '5° 以內', '10° 以內', '固定偏（95% 範圍）']));
    const angle = (label, list, diff) => {
        const s = spread(list.map(diff));
        if (s) out.push(line([label, s.n, deg(s.median) + '（' + span(range(list, l => spread(l.map(diff)).median)) + '）', deg(s.mean) + '（' + span(range(list, l => spread(l.map(diff)).mean)) + '）', deg(s.p90), percentText(s.within5), percentText(s.within10),
            signed(s.bias) + '（' + (range(list, l => spread(l.map(diff)).bias) || []).map(signed).join('～') + '）']));
    };
    const squats = rows.filter(r => r.exercise === 6), lunges = rows.filter(r => r.exercise === 5), knee = r => r.min - r.trueMin, thigh = r => r.level - r.trueLevel;
    angle('深蹲：膝蓋', squats, knee);
    angle('深蹲：大腿離水平幾度', squats, thigh);
    angle('弓箭步：膝蓋（比較直的那一腳）', lunges, knee);
    angle('　拿掉旁邊有人的：深蹲大腿', squats.filter(r => !crowd(r)), thigh);
    angle('　拿掉旁邊有人的：弓箭步膝蓋', lunges.filter(r => !crowd(r)), knee);
    for (const [label, list] of [['深蹲', squats], ['弓箭步', lunges]]) {
        const lag = list.length ? lagOf(list, truths) : null;
        if (lag) out.push('', label + '每一格的膝蓋角度（' + lag.zero.n + ' 格）：直接比，中位數差 ' + deg(lag.zero.median) + '、平均 ' + deg(lag.zero.mean) + '；網站慢 ' + Math.round(lag.best.frames * 1000 / FPS) + ' 毫秒，對齊以後中位數 ' + deg(lag.best.median) + '、平均 ' + deg(lag.best.mean) + '。');
    }
    out.push('', '每個人（中位數）：', '', ...head(['人', '深蹲膝蓋', '深蹲大腿', '弓箭步膝蓋']));
    for (const p of [...new Set(rows.map(r => r.person))].sort((a, b) => a - b)) {
        const cell = (list, diff) => { const s = spread(list.filter(r => r.person === p).map(diff)); return s ? signed(s.bias) + '（' + s.n + ' 下）' : '—'; };
        out.push(line([p, cell(squats, knee), cell(squats, thigh), cell(lunges, knee)]));
    }
    const d = depthSummary(squats);
    out.push('', '## 深度判斷（側面的深蹲）', '', '和動捕一樣：' + d.all.same + '／' + d.all.n + '（' + percentText(d.all.same / d.all.n) + '）；差兩級 ' + d.all.two + ' 下。離門檻 5° 以外的：' + d.far.same + '／' + d.far.n + '（' + percentText(d.far.same / d.far.n) + '）。', '',
        ...head(['動捕＼網站', ...GRADES.map(g => GRADE_TEXT[g])]), ...d.table.map((r, i) => line([GRADE_TEXT[GRADES[i]], ...r])));
    out.push('', '## 拍攝角度', '', ...head(['資料標的', '網站說側面', '斜側面', '正面', '看不出來']));
    for (const v of ['side', 'half', 'front']) {
        const sum = { side: 0, oblique: 0, front: 0, none: 0 };
        for (const s of scored) if (s.set.view === v && s.set.exercise !== 3) for (const k of Object.keys(sum)) sum[k] += s.view[k];
        const n = Object.values(sum).reduce((a, b) => a + b, 0);
        if (n) out.push(line([VIEW_TEXT[v], ...['side', 'oblique', 'front', 'none'].map(k => percentText(sum[k] / n))]));
    }
    out.push('', '## 對和錯（側面；資料只標對錯，沒寫錯在哪裡）', '', ...head(['動作', '怎麼算「說有錯」', '做錯的抓到', '做對的誤報', '報了什麼']));
    // 12/28 多看兩樣（事後）：網站的 AI 怎麼說；手撐桌子的伏地挺身（趴著的方向不一樣，側面是 17 號拍的）
    const count = ids => Object.entries(ids.reduce((n, id) => ({ ...n, [id]: (n[id] || 0) + 1 }), {})).map(([id, n]) => (errorShort(id) || id) + ' ' + n).join('、') || '沒有';
    for (const e of [6, 5, 3]) {
        const list = (e === 3 ? of(3, 'side') : side.filter(s => s.set.exercise === e)).flatMap(s => s.reps).filter(r => r.label && !r.front), rules = count(list.flatMap(r => r.errors));
        if (!list.length) continue;
        for (const [label, said, what] of [['姿勢錯誤或深度沒到位', r => r.errors.length > 0 || r.depth !== 'good', rules], ['只看姿勢錯誤（事後）', r => r.errors.length > 0, rules],
            ['AI 說有錯（事後）', r => r.ai !== null && r.ai !== 'good', count(list.map(r => r.ai).filter(id => id && id !== 'good'))]]) {
            const c = judgeSummary(list, said);
            out.push(line([name(e), label, c.tp + '／' + (c.tp + c.fn), c.fp + '／' + (c.fp + c.tn), what]));
        }
    }
    const guess = (list, label) => {
        const share = {};
        let n = 0;
        for (const s of list) for (const [k, v] of Object.entries(s.activity)) { share[k] = (share[k] || 0) + v; n += v; }
        out.push(line([label, ...['squat', 'lunge', 'pushup', 'plank', 'stand'].map(k => percentText((share[k] || 0) / n))]));
    };
    out.push('', '## 不選動作時，AI 猜在做什麼', '', ...head(['影片裡做的', '深蹲', '弓箭步', '伏地挺身', '棒式', '休息']));
    for (const e of [6, 5, 3]) for (const v of ['side', 'half', 'front']) if (of(e, v).length) guess(of(e, v), name(e) + '（' + VIEW_TEXT[v] + '）');
    for (const o of others) guess([o], o.label);
    if (others.length) {
        out.push('', '## 做別的動作，會不會亂數', '', ...head(['影片裡做的', '做了幾下', '選深蹲', '選弓箭步', '選伏地挺身', '選棒式（秒）']));
        for (const o of others) out.push(line([o.label, o.reps, o.counts.squat, o.counts.lunge, o.counts.pushup, o.counts.plank]));
    }
    return out;
}

const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
export async function main(args) {
    const at = args.indexOf('--out'), out = at >= 0 ? args[at + 1] : null, rest = at >= 0 ? args.filter((_, i) => i !== at && i !== at + 1) : args;
    if (rest[0] === 'sets' && rest[1] && out) {
        const sets = setsOf(parseSegments(await readFile(rest[1], 'utf8')));
        await writeFile(out, JSON.stringify(sets));
        console.log(sets.length + ' 段，' + Math.round(sets.reduce((s, x) => s + x.to - x.from + 1, 0) / FPS / 60) + ' 分鐘');
        return;
    }
    if (rest.length !== 1 || (at >= 0 && !out)) {
        console.error('用法：node tools/rehab24.mjs sets <Segmentation.csv> --out <sets.json>，或 node tools/rehab24.mjs datasets/rehab24 [--out 報告.md]（見 docs/rehab24.md）');
        process.exitCode = 1;
        return;
    }
    const dir = rest[0], sets = await readJson(join(dir, 'sets.json')), truths = new Map(), scored = [], others = new Map();
    for (const set of sets) {
        const file = join(dir, 'rec', set.name + '.json');
        if (!existsSync(file)) continue;
        const text = await readFile(file, 'utf8');
        if (EXERCISES[set.exercise].workout) {
            if (!truths.has(set.video)) truths.set(set.video, truthSeries(await readJson(join(dir, 'truth', set.video + '.json'))));
            scored.push(await scoreSet(set, text, truths.get(set.video)));
        } else {
            const label = EXERCISES[set.exercise].name, o = others.get(label) || { label, reps: 0, counts: { squat: 0, lunge: 0, pushup: 0, plank: 0 }, activity: {} };
            others.set(label, await scoreOther(o, set, text));
        }
    }
    const text = reportLines(scored, truths, [...others.values()]).join('\n') + '\n';
    if (out) await writeFile(out, text);
    else console.log(text);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
