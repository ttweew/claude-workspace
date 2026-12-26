// Mendeley 七種健身動作影片（公開資料集，12/10）：深蹲、伏地挺身 → 模型對照頁算的錄製檔（MediaPipe lite、YOLO26n，每秒 15 格）
//   → 找到人的比例、網站判斷的拍攝角度、數次數（正面看屁股的高度、側面網站的角度）、做對做錯和網站報的錯、AI、深度
// 資料：Mendeley Data「A Multi-View Raw Video Dataset of Seven Fitness Exercises with Good/Bad Form Labels」
//   https://data.mendeley.com/datasets/kgbb3yn47p/3（CC BY 4.0）。26 人在健身房用手機拍，每個人每種動作做對（good）、做錯（bad）各一段，
//   每一段有正面、側面、斜側面三支手機（同一次動作，各自開始、停止錄：多半只差 1～2 秒，少數差很多，例如 s021 做對的深蹲側面 12 秒、正面 30 秒）。
//   伏地挺身有幾位三支手機不是同一次動作（12/22 看曲線：s001 做錯的，正面每一下 2.2 秒、側面 1.3 秒），三支手機的下數不能直接比。
//   只標了做對或做錯，沒寫哪一種錯、做了幾下；臉作者打了馬賽克
//   有 13 支放錯（重複、標籤矛盾），不用：見 misfiled
// 原始影片、錄製檔不放進 repo（.gitignore 的 datasets/）；怎麼做、結果、限制見 docs/mendeley.md
// 用法（在專案資料夾）：
//   node tools/mendeley.mjs 錄製檔資料夾 [--out 報告.md]
//   錄製檔：subject_XXX_<squat|push_up>_<good|bad>_<front|side|diagonal>_A.json（模型 A）、_B.json（模型 B），模型對照頁下載的；
//   自動跑模型對照頁時另外存的 _run.json 不看
// 報告：1. 找到人  2. 拍攝角度  3. 深蹲數次數（含站直的門檻試算）  4. 伏地挺身數次數  5. 做對、做錯：網站報的錯  6. AI 模型  7. 深度  8. 每一段
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRecording, analyzeRecording, needsFrameSize } from '../js/data/replay-core.js';
import { keyOfFile, profileOf, hasFeet } from '../js/ai/models.js';
import { judgeRep, modelSource } from '../js/analysis/ai-judge.js';
import { errorShort, unjudgedRules } from '../js/analysis/form.js';
import { VIEW_NAMES } from '../js/analysis/view.js';
import { SQUAT_CONFIG, DEPTH_RULE } from '../js/analysis/squat.js';
import { PUSHUP_CONFIG } from '../js/analysis/workouts.js';
import { HIP_RULES, hipHeights, hipCount } from './hip-count.mjs';
import { mainView, VIEWS } from './mmfit.mjs';
import { spokenErrors } from './spoken.mjs';

// 檔名：資料集自己的代號（subject_001，不是名字）、動作、做對或做錯、哪一支手機、哪一個模型；外面來的檔名先比對格式
const FILE = /^subject_(\d{3})_(squat|push_up)_(good|bad)_(front|side|diagonal)_([AB])\.json$/;
// 資料集的兩個動作 → 網站的動作、名字、計次看的關節、深度到位的門檻
export const EXERCISES = {
    squat: { workout: 'squat', name: '深蹲', jointName: '膝蓋', standard: DEPTH_RULE },
    push_up: { workout: 'pushup', name: '伏地挺身', jointName: '手肘', standard: '手肘 ' + PUSHUP_CONFIG.good + '° 以下' }
};
export const CAMERAS = ['front', 'side', 'diagonal'];
export const CAMERA_NAMES = { front: '正面', side: '側面', diagonal: '斜側面' };
export const QUALITIES = ['good', 'bad'];
export const QUALITY_NAMES = { good: '做對', bad: '做錯' };
export const SIDES = ['A', 'B'];
const MAX_BYTES = 50e6;      // 錄製檔最大 50 MB（一段約 30 秒、450 格，MediaPipe 約 0.7 MB）
const isExercise = x => Object.prototype.hasOwnProperty.call(EXERCISES, x);

export function parseName(name) {
    const m = FILE.exec(name);
    return m ? { subject: 's' + m[1], exercise: m[2], quality: m[3], camera: m[4], side: m[5] } : null;
}

// 資料集自己放錯的影片（12/23）：比對 294 支影片檔的指紋，有 9 對一模一樣（骨架對齊時間再比一次，沒有剪過、重新壓過的重複）
//   放成別人的：看衣服和同一個人另外兩支手機的影片，認得出是誰，只留本人那一支
//   同一個人的同一支影片又放在「做對」又放在「做錯」：不知道哪一個對，兩支都不用
// 不處理的話，同一個人算兩次；AI「只考沒看過的人」時，考的那一支其實訓練時看過
const COPIED = [   // [放錯的, 本人]
    [['s005', 'squat', 'good', 'side'], 's006'], [['s005', 'squat', 'bad', 'side'], 's006'],
    [['s026', 'squat', 'bad', 'side'], 's015', 'good'],   // s015 做對的那一支，放成 s026 做錯的
    [['s013', 'push_up', 'good', 'side'], 's010'], [['s014', 'push_up', 'bad', 'side'], 's020']
];
const BOTH_LABELS = [['s003', 'squat', 'diagonal'], ['s023', 'squat', 'side'], ['s019', 'push_up', 'side'], ['s023', 'push_up', 'front']];
const MISFILED = new Map([
    ...COPIED.map(([key, owner, quality = key[2]]) => [key.join('|'), '資料集放錯：和 ' + owner + ' 的「' + (quality === 'good' ? '做對' : '做錯') + '」是同一支影片，看衣服是 ' + owner]),
    ...BOTH_LABELS.flatMap(([s, ex, cam]) => ['good', 'bad'].map(q => [[s, ex, q, cam].join('|'), '資料集放錯：「做對」和「做錯」是同一支影片，不知道哪一個對']))
]);
// 檔名的資訊（parseName）→ 不能用的原因；可以用的是空字串
export const misfiled = info => MISFILED.get([info.subject, info.exercise, info.quality, info.camera].join('|')) || '';
// 只看在做什麼動作、不看做得對不對時（認動作的 AI，real-activity.mjs）：標籤矛盾的那幾支動作還是對的，留「做對」那一支，不要算兩次就好
export const repeated = info => (info.quality === 'good' && BOTH_LABELS.some(([s, ex, cam]) => s === info.subject && ex === info.exercise && cam === info.camera) ? '' : misfiled(info));

// 一個錄製檔 → { model（js/ai/models.js 的代號）, found（看得到人的格子比例，經過擋鬼點）, view（網站判斷的拍攝角度）,
//   items（網站數到的每一下）, seconds（錄了幾秒：最後一格的時間）, hip（深蹲：看屁股的高度數到幾下，tools/hip-count.mjs；量不到是 null） } 或 { why }
// 檔案先用網站的 parseRecording 檢查（和重播分析同一套），不是那個動作、沒記畫面大小的不算
export async function analyzeFile(text, exercise) {
    if (!isExercise(exercise)) return { why: '不認得的動作' };
    const ex = EXERCISES[exercise];
    let parsed;
    try {
        parsed = parseRecording(text);
    } catch {
        return { why: '不是網站的錄製檔' };
    }
    const meta = parsed.meta;
    if (meta.workout !== ex.workout) return { why: '不是' + ex.name + '的錄製檔' };
    if (needsFrameSize(meta)) return { why: '檔案沒有記錄畫面大小' };
    const r = await analyzeRecording(parsed, meta.videoWidth, meta.videoHeight, { workout: ex.workout });
    let present = 0;
    for (let i = 0; i < r.n; i++) if (r.present[i]) present++;
    const last = parsed.frames[parsed.frames.length - 1];
    const out = { model: keyOfFile(meta.model), found: r.n ? present / r.n : 0, view: mainView(r), items: r.reps, seconds: last ? last.t / 1000 : 0 };
    if (exercise === 'squat') out.hip = hipCount(hipHeights(parsed.frames), HIP_RULES.squat);
    return out;
}

// 資料夾 → { videos: [{ subject, exercise, quality, camera, sides: { A, B } }], skipped: [{ file, why }] }
// keep(檔名的資訊)：只算要的檔（站直的門檻試算只重算側面的深蹲）；不要的不算跳過
export async function collect(dir, keep = () => true) {
    const videos = new Map(), skipped = [];
    for (const name of (await readdir(dir)).sort()) {
        if (!name.endsWith('.json') || name.endsWith('_run.json')) continue;
        const info = parseName(name);
        if (!info) {
            skipped.push({ file: name, why: '檔名不對' });
            continue;
        }
        if (!keep(info)) continue;
        const wrong = misfiled(info);
        if (wrong) {
            skipped.push({ file: name, why: wrong });
            continue;
        }
        const path = join(dir, name);
        const st = await stat(path);
        if (!st.isFile() || st.size > MAX_BYTES) {
            skipped.push({ file: name, why: '不是檔案或太大' });
            continue;
        }
        const r = await analyzeFile(await readFile(path, 'utf8'), info.exercise);
        if (r.why) {
            skipped.push({ file: name, why: r.why });
            continue;
        }
        const key = [info.subject, info.exercise, info.quality, info.camera].join('|');
        if (!videos.has(key)) videos.set(key, { subject: info.subject, exercise: info.exercise, quality: info.quality, camera: info.camera, sides: {} });
        videos.get(key).sides[info.side] = r;
    }
    return { videos: [...videos.values()], skipped };
}

// 每個模型位置（A、B）用的是哪個模型：照檔案裡寫的，第一個看到的
export function sideModels(videos) {
    const out = {};
    for (const side of SIDES) {
        const v = videos.find(x => x.sides[side]);
        if (v) out[side] = v.sides[side].model;
    }
    return out;
}

const median = xs => {
    const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
    return s.length ? s[s.length >> 1] : null;
};

// 1. 找到人：每個模型、動作、手機，看得到人的格子比例的中位數、低於一半的段數
export function foundRows(videos) {
    const rows = [];
    for (const side of SIDES) for (const exercise of Object.keys(EXERCISES)) for (const camera of CAMERAS) {
        const list = videos.filter(v => v.exercise === exercise && v.camera === camera && v.sides[side]).map(v => v.sides[side].found);
        if (!list.length) continue;
        rows.push({ side, exercise, camera, n: list.length, median: median(list), low: list.filter(f => f < 0.5).length });
    }
    return rows;
}

// 2. 拍攝角度：資料集寫的手機 → 網站看成哪一種（每一段取看得到人的格子裡最多的那種，都看不出來是 null）
export function viewRows(videos) {
    const rows = [];
    for (const side of SIDES) for (const camera of CAMERAS) {
        const list = videos.filter(v => v.camera === camera && v.sides[side]);
        if (!list.length) continue;
        const count = { side: 0, oblique: 0, front: 0, none: 0 };
        for (const v of list) count[VIEWS.includes(v.sides[side].view) ? v.sides[side].view : 'none']++;
        rows.push({ side, camera, n: list.length, count });
    }
    return rows;
}

// 差幾下 → 「一樣」「差 1 下」「差 2 下以上」
const tally = diffs => ({ n: diffs.length, same: diffs.filter(d => d === 0).length, off1: diffs.filter(d => Math.abs(d) === 1).length,
    off2: diffs.filter(d => Math.abs(d) >= 2).length, fewer: diffs.filter(d => d <= -2).length, more: diffs.filter(d => d >= 2).length });
const hipOf = (v, side) => (v && v.sides[side] && Number.isInteger(v.sides[side].hip) ? v.sides[side].hip : null);
const countOf = (v, side) => (v && v.sides[side] ? v.sides[side].items.length : null);
// 同一個人、同一個動作、做對或做錯的三支手機
function sessions(videos, exercise) {
    const map = new Map();
    for (const v of videos.filter(x => x.exercise === exercise)) {
        const key = v.subject + '|' + v.quality;
        if (!map.has(key)) map.set(key, { subject: v.subject, quality: v.quality, cams: {} });
        map.get(key).cams[v.camera] = v;
    }
    return [...map.values()].sort((a, b) => (a.subject + a.quality).localeCompare(b.subject + b.quality));
}

// 三支手機各自開始、停止錄：和正面的長度差超過這個秒數就不拿來比（12/10 量的：深蹲側面 50 組有 6 組、伏地挺身 48 組有 8 組超過；
//   例如 s021 做對的深蹲，側面只錄到最後 12 秒、人站著，正面 30 秒做了 12 下）。差 3 秒以內的開頭、結尾也不一定對齊，差 1 下是正常的
export const MAX_LENGTH_GAP_S = 3;
// 同一段側面影片的參考答案：B 看屁股的高度。MediaPipe（A）側面拍時另一邊的髖、腳踝常常不夠清楚，量不到（50 段只有 3 段量得到）；
//   B 找到人要有這個比例以上才拿來當參考（找不到人的格子，屁股的高度也是斷的）
export const REF_SIDE = 'B';
export const REF_MIN_FOUND = 0.8;
// 試算別的「站直」門檻（js/analysis/squat.js 的 SQUAT_CONFIG.up）：12/10 看到很多人連續蹲、站起來膝蓋只到 148～156°
//   （s010 做對：側面 16 下，那時要 160° 才算站直，只數到 4 下，見 docs/mendeley.md）
//   12/22 網站改成 150°，留著以前的 160° 一起列出來比
export const OLD_STAND = 160;
export const STAND_TRIALS = [OLD_STAND];
export async function withStand(up, fn) {
    if (!Number.isFinite(up) || up <= SQUAT_CONFIG.down || up > 180) throw new Error('站直的門檻要在 ' + SQUAT_CONFIG.down + '° 和 180° 之間');
    const before = SQUAT_CONFIG.up;
    SQUAT_CONFIG.up = up;
    try {
        return await fn();
    } finally {
        SQUAT_CONFIG.up = before;
    }
}
const refOf = v => {
    const r = v && v.sides[REF_SIDE];
    return r && r.found >= REF_MIN_FOUND && Number.isInteger(r.hip) ? r.hip : null;
};
const secondsOf = v => {
    if (!v) return null;
    const r = v.sides.A || v.sides.B;
    return r && Number.isFinite(r.seconds) ? r.seconds : null;
};
// 這一支手機和正面的長度差在 MAX_LENGTH_GAP_S 以內（量不到長度的當作不能比）
const sameLength = (v, front) => {
    const a = secondsOf(v), b = secondsOf(front);
    return a !== null && b !== null && Math.abs(a - b) <= MAX_LENGTH_GAP_S;
};

// 3. 深蹲數次數（資料集沒有標做了幾下）
//   agree：兩個模型看屁股的高度數到的一不一樣（同一段影片，每支手機）
//   vsFront：同一次動作，側面網站數的、斜側面和側面看屁股的高度，和正面看屁股的高度比（同一個模型）；和正面長度差太多的不比（tooLong 數幾組）
export function squatCountRows(videos) {
    const agree = [];
    for (const camera of CAMERAS) {
        const diffs = videos.filter(v => v.exercise === 'squat' && v.camera === camera).map(v => [hipOf(v, 'A'), hipOf(v, 'B')])
            .filter(([a, b]) => a !== null && b !== null).map(([a, b]) => b - a);
        if (diffs.length) agree.push({ camera, ...tally(diffs) });
    }
    const list = sessions(videos, 'squat');
    const tooLong = {};
    for (const camera of ['side', 'diagonal']) tooLong[camera] = list.filter(s => s.cams[camera] && s.cams.front && !sameLength(s.cams[camera], s.cams.front)).length;
    const vsFront = [];
    for (const side of SIDES) {
        // 正面、斜側面的網站（12/14 起正面也數：看屁股的高度邊做邊數，斜側面看角度、正面的格子看屁股的高度）
        for (const [how, camera, pick] of [['正面：網站（正面也數）', 'front', v => countOf(v, side)],
            ['側面：網站（膝蓋的角度）', 'side', v => countOf(v, side)], ['側面：看屁股的高度', 'side', v => hipOf(v, side)],
            ['斜側面：網站', 'diagonal', v => countOf(v, side)], ['斜側面：看屁股的高度', 'diagonal', v => hipOf(v, side)]]) {
            const diffs = list.filter(s => sameLength(s.cams[camera], s.cams.front)).map(s => [pick(s.cams[camera]), hipOf(s.cams.front, side)])
                .filter(([x, f]) => x !== null && f !== null).map(([x, f]) => x - f);
            if (diffs.length) vsFront.push({ side, how, ...tally(diffs), median: median(diffs) });
        }
    }
    return { agree, vsFront, tooLong };
}

// 3. 同一段側面影片：網站數的（膝蓋的角度）和 B 看屁股的高度比，做對、做錯分開
//   trials = [{ up, videos }]：站直的門檻換成別的數字重算的側面深蹲（collect + withStand）；網站現在的門檻用 videos 本身
export function standRows(videos, trials = []) {
    const base = videos.filter(v => v.exercise === 'squat' && v.camera === 'side');
    const rows = [];
    for (const { up, list } of [{ up: SQUAT_CONFIG.up, list: base }, ...trials.map(t => ({ up: t.up, list: t.videos }))]) {
        for (const side of SIDES) for (const quality of QUALITIES) {
            const diffs = [];
            let counted = 0, ref = 0;
            for (const v of base.filter(x => x.quality === quality)) {
                const r = refOf(v);
                const c = countOf(list.find(x => x.subject === v.subject && x.exercise === 'squat' && x.quality === quality && x.camera === 'side'), side);
                if (r === null || c === null) continue;
                diffs.push(c - r);
                counted += c;
                ref += r;
            }
            if (diffs.length) rows.push({ up, side, quality, ...tally(diffs), median: median(diffs), counted, ref });
        }
    }
    return rows;
}

// 4. 伏地挺身數次數（12/22 起哪個方向都數，js/analysis/press-count.js）：兩個模型在同一段側面影片數的一不一樣，每支手機的段數到幾下、其中幾下只數次數
export function pushupCountRows(videos) {
    const list = videos.filter(v => v.exercise === 'push_up');
    const diffs = list.filter(v => v.camera === 'side').map(v => [countOf(v, 'A'), countOf(v, 'B')]).filter(([a, b]) => a !== null && b !== null).map(([a, b]) => b - a);
    const cams = [];
    for (const side of SIDES) for (const camera of CAMERAS) {
        const items = list.filter(v => v.camera === camera && v.sides[side]).map(v => v.sides[side].items), counts = items.map(x => x.length);
        if (counts.length) cams.push({ side, camera, n: counts.length, zero: counts.filter(c => c === 0).length, median: median(counts),
            total: counts.reduce((a, b) => a + b, 0), front: items.flat().filter(it => it.front).length });
    }
    return { agree: diffs.length ? tally(diffs) : null, cams };
}

// 5～7. 側面拍、網站有數到的那幾下：做對、做錯各報了哪些錯、AI 說做對的比例、深度
export function repRows(videos) {
    const rows = [];
    for (const side of SIDES) for (const exercise of Object.keys(EXERCISES)) for (const quality of QUALITIES) {
        const list = videos.filter(v => v.exercise === exercise && v.quality === quality && v.camera === 'side' && v.sides[side]);
        if (!list.length) continue;
        // 只數次數的那幾下（12/14 起側面的影片偶爾有幾格判成正面；12/22 起伏地挺身看不到手肘時）沒判斷錯誤：報錯、AI、深度都不算
        const items = list.flatMap(v => v.sides[side].items).filter(it => !it.front);
        const errors = new Map();
        let flagged = 0, aiGood = 0, aiN = 0;
        for (const it of items) {
            const errs = it.errors || [];
            if (errs.length) flagged++;
            for (const e of errs) errors.set(e, (errors.get(e) || 0) + 1);
            const j = judgeRep(EXERCISES[exercise].workout, it);
            if (j) {
                aiN++;
                if (j.ai.label === 'good') aiGood++;
            }
        }
        const depth = { good: 0, close: 0, shallow: 0 };
        for (const it of items) if (Object.prototype.hasOwnProperty.call(depth, it.depth)) depth[it.depth]++;
        rows.push({
            side, exercise, quality, videos: list.length, counted: list.filter(v => v.sides[side].items.length).length,
            videosFlagged: list.filter(v => v.sides[side].items.some(it => (it.errors || []).length)).length,
            // 一整組看（12/26）：同一種錯連續兩下，網站才會開口（tools/spoken.mjs）
            videosSpoken: list.filter(v => spokenErrors(v.sides[side].items).size).length,
            n: items.length, flagged, errors, aiGood, aiN, depth, median: median(items.map(it => it.min).filter(Number.isFinite).map(Math.round))
        });
    }
    return rows;
}

const pct = (a, n) => (n ? a + '／' + n + '（' + Math.round(a / n * 1000) / 10 + '%）' : '—');
const percent = x => (x === null ? '—' : Math.round(x * 100) + '%');
const errorText = errors => (errors.size ? [...errors].map(([e, c]) => errorShort(e) + ' ' + c).join('、') : '—');
const modelName = key => (key ? profileOf(key).label : 'MediaPipe（檔案沒寫模型）');
const viewText = v => (v ? VIEW_NAMES[v] : '看不出來');
const signed = d => (d === null ? '—' : d > 0 ? '+' + d : String(d));

export function reportLines({ videos, skipped, trials = [] }) {
    const models = sideModels(videos);
    const who = side => side + ' ' + modelName(models[side]);
    const lines = ['# Mendeley 七種健身動作影片：深蹲、伏地挺身（網站的模型對照頁算的）', ''];
    const people = new Set(videos.map(v => v.subject));
    const per = Object.keys(EXERCISES).map(e => EXERCISES[e].name + ' ' + videos.filter(v => v.exercise === e).length + ' 段').join('、');
    lines.push(people.size + ' 人、' + videos.length + ' 段（' + per + '）'
        + (skipped.length ? '；跳過 ' + skipped.length + ' 個（' + [...new Set(skipped.map(s => s.why.split('：')[0]))].join('、') + '）' : ''));
    lines.push('', '模型：' + SIDES.filter(s => s in models).map(who).join('、') + '（模型對照頁算的，每秒 15 格）。資料集只標了做對或做錯，沒寫哪一種錯、做了幾下。', '');

    lines.push('## 1. 找到人（看得到人的格子比例，中位數）', '', '| 模型 | 動作 | 手機 | 段數 | 找到人（中位數） | 不到一半的段數 |', '|---|---|---|---|---|---|');
    for (const r of foundRows(videos)) {
        lines.push('| ' + who(r.side) + ' | ' + EXERCISES[r.exercise].name + ' | ' + CAMERA_NAMES[r.camera] + ' | ' + r.n + ' | ' + percent(r.median) + ' | ' + r.low + ' |');
    }

    lines.push('', '## 2. 拍攝角度：資料集寫的手機 → 網站看成哪一種', '', '每一段取看得到人的格子裡最多的那種。網站在側面、斜側面看角度數次數；'
        + '深蹲 12/14 起正面拍時看屁股、只數次數；伏地挺身 12/22 起不管哪個方向都看肩膀離手的高度，看不到手肘時只數次數。', '',
        '| 模型 | 資料集寫的 | 段數 | ' + VIEW_NAMES.side + ' | ' + VIEW_NAMES.oblique + ' | ' + VIEW_NAMES.front + ' | 看不出來 |', '|---|---|---|---|---|---|---|');
    for (const r of viewRows(videos)) {
        lines.push('| ' + who(r.side) + ' | ' + CAMERA_NAMES[r.camera] + ' | ' + r.n + ' | ' + r.count.side + ' | ' + r.count.oblique + ' | ' + r.count.front + ' | ' + r.count.none + ' |');
    }

    const sq = squatCountRows(videos);
    lines.push('', '## 3. 深蹲數次數（資料集沒有標做了幾下）', '',
        '看屁股的高度：tools/hip-count.mjs，12/9 的算法（門檻是用 MM-Fit 選的）；網站 12/22 起改看屁股往下多少（js/analysis/front-count.js）。', '',
        '兩個模型看屁股的高度數到的（同一段影片，B 減 A）：', '', '| 手機 | 段數 | 一樣 | 差 1 下 | 差 2 下以上 |', '|---|---|---|---|---|');
    for (const r of sq.agree) lines.push('| ' + CAMERA_NAMES[r.camera] + ' | ' + r.n + ' | ' + pct(r.same, r.n) + ' | ' + r.off1 + ' | ' + r.off2 + ' |');
    const stand = standRows(videos, trials);
    if (stand.length) {
        lines.push('', '同一段側面影片：網站數的（膝蓋的角度）減 ' + who(REF_SIDE) + ' 看屁股的高度（' + REF_SIDE + ' 找到人 ' + Math.round(REF_MIN_FOUND * 100) + '% 以上、量得到的段）。'
            + '網站現在膝蓋 ' + SQUAT_CONFIG.up + '° 以上才算站直、這一下做完' + (trials.length ? '；' + trials.map(x => x.up + '°' + (x.up === OLD_STAND ? '（12/22 以前的門檻）' : '')).join('、') + ' 是試算' : '') + '。', '',
            '| 站直 | 模型 | 資料集 | 段數 | 一樣 | 差 1 下 | 少 2 下以上 | 多 2 下以上 | 差幾下（中位數） | 數到的下數／看屁股的 |', '|---|---|---|---|---|---|---|---|---|---|');
        for (const r of stand) {
            lines.push('| ' + r.up + '°' + (r.up === SQUAT_CONFIG.up ? '（網站）' : '') + ' | ' + who(r.side) + ' | ' + QUALITY_NAMES[r.quality] + ' | ' + r.n + ' | ' + pct(r.same, r.n)
                + ' | ' + r.off1 + ' | ' + r.fewer + ' | ' + r.more + ' | ' + signed(r.median) + ' | ' + r.counted + '／' + r.ref + ' |');
        }
    }
    lines.push('', '和正面看屁股的高度比（同一個模型，減正面的；「正面：網站」是同一段影片，網站邊做邊數、看屁股的高度整組算完）。三支手機各自開始、停止錄：和正面的長度差 ' + MAX_LENGTH_GAP_S + ' 秒以上的不比（側面 '
        + sq.tooLong.side + ' 組、斜側面 ' + sq.tooLong.diagonal + ' 組），差 1 下是正常的。', '', '| 模型 | 怎麼數 | 段數 | 一樣 | 差 1 下 | 少 2 下以上 | 多 2 下以上 | 差幾下（中位數） |', '|---|---|---|---|---|---|---|---|');
    for (const r of sq.vsFront) {
        lines.push('| ' + who(r.side) + ' | ' + r.how + ' | ' + r.n + ' | ' + pct(r.same, r.n) + ' | ' + r.off1 + ' | ' + r.fewer + ' | ' + r.more + ' | ' + signed(r.median) + ' |');
    }

    const pu = pushupCountRows(videos);
    lines.push('', '## 4. 伏地挺身數次數（資料集沒有標做了幾下）', '', '| 模型 | 手機 | 段數 | 網站數到 0 下的段數 | 數到的下數（中位數） | 共數到 | 其中只數次數的 |', '|---|---|---|---|---|---|---|');
    for (const r of pu.cams) lines.push('| ' + who(r.side) + ' | ' + CAMERA_NAMES[r.camera] + ' | ' + r.n + ' | ' + r.zero + ' | ' + (r.median === null ? '—' : r.median) + ' | ' + r.total + ' | ' + r.front + ' |');
    if (pu.agree) lines.push('', '側面的同一段，兩個模型數到的：' + r2(pu.agree) + '。');

    const reps = repRows(videos);
    lines.push('', '## 5. 做對、做錯：網站報的錯（側面拍、網站有數到的）', '',
        '資料集沒寫做錯的是哪一種錯。好的判斷：做對的影片很少報錯、做錯的影片常常報錯。會開口：同一種錯連續兩下，網站才會講。', '',
        '| 模型 | 動作 | 資料集 | 段數 | 有數到的段 | 有報錯的段 | 網站會開口的段 | 數到的下數 | 有報錯的下數 | 報的錯 |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const r of reps) {
        lines.push('| ' + who(r.side) + ' | ' + EXERCISES[r.exercise].name + ' | ' + QUALITY_NAMES[r.quality] + ' | ' + r.videos + ' | ' + r.counted + ' | ' + pct(r.videosFlagged, r.counted)
            + ' | ' + pct(r.videosSpoken, r.counted)
            + ' | ' + r.n + ' | ' + pct(r.flagged, r.n) + ' | ' + errorText(r.errors) + ' |');
    }
    // 沒有腳跟、腳尖的模型（YOLO）判斷不了要看腳的錯：寫出來，不然「沒報錯」看起來像真的沒錯
    for (const side of SIDES.filter(s => s in models)) {
        for (const exercise of Object.keys(EXERCISES)) {
            const blind = unjudgedRules(EXERCISES[exercise].workout, hasFeet(models[side]));
            if (blind.length && reps.some(r => r.side === side && r.exercise === exercise && r.n)) {
                lines.push('', who(side) + ' 沒有腳跟、腳尖的點，' + EXERCISES[exercise].name + '判斷不了' + blind.map(b => '「' + b + '」').join('') + '。');
            }
        }
    }

    lines.push('', '## 6. 網站現在的 AI 模型：說做對的下數', '', ...Object.values(EXERCISES).map(e => '- ' + e.name + '：' + modelSource(e.workout).replace(/^示範：/, '') + '。'),
        '- 12/15 起網站的 AI 就是用這份資料訓練的（做對的側面影片）：這些人它看過，數字會偏高，不能拿來說 AI 有多準；沒看過的人考幾分見 docs/real-mix.md。', '', '| 模型 | 動作 | 資料集 | AI 說做對 |', '|---|---|---|---|');
    for (const r of reps) lines.push('| ' + who(r.side) + ' | ' + EXERCISES[r.exercise].name + ' | ' + QUALITY_NAMES[r.quality] + ' | ' + pct(r.aiGood, r.aiN) + ' |');

    lines.push('', '## 7. 深度（側面拍、網站有數到的，最低的角度）', '', '| 模型 | 動作 | 資料集 | 到位 | 再低一點 | 太淺 | 膝蓋（手肘）最低的角度（中位數） | 網站的到位 |', '|---|---|---|---|---|---|---|---|');
    for (const r of reps) {
        lines.push('| ' + who(r.side) + ' | ' + EXERCISES[r.exercise].name + ' | ' + QUALITY_NAMES[r.quality] + ' | ' + r.depth.good + ' | ' + r.depth.close + ' | ' + r.depth.shallow
            + ' | ' + (r.median === null ? '—' : r.median + '°') + ' | ' + EXERCISES[r.exercise].standard + ' |');
    }

    lines.push('', '## 8. 每一段', '', '秒：錄了幾秒（無條件捨去）；數到：網站數到幾下（報的錯）；屁股：看屁股的高度數到幾下（深蹲才有）。', '',
        '| 人 | 動作 | 資料集 | 手機 | 秒 | ' + SIDES.map(s => s + ' 找到人 | ' + s + ' 角度 | ' + s + ' 數到 | ' + s + ' 屁股').join(' | ') + ' |',
        '|---|---|---|---|---|' + SIDES.map(() => '---|---|---|---|').join(''));
    const order = (a, b) => (a.subject + a.exercise + a.quality + CAMERAS.indexOf(a.camera)).localeCompare(b.subject + b.exercise + b.quality + CAMERAS.indexOf(b.camera));
    for (const v of [...videos].sort(order)) {
        const cells = SIDES.map(s => {
            const r = v.sides[s];
            if (!r) return '— | — | — | —';
            const errors = new Map();
            for (const it of r.items) for (const e of it.errors || []) errors.set(e, (errors.get(e) || 0) + 1);
            return percent(r.found) + ' | ' + viewText(r.view) + ' | ' + r.items.length + (errors.size ? '（' + errorText(errors) + '）' : '') + ' | ' + (r.hip === undefined ? '—' : r.hip === null ? '量不到' : r.hip);
        });
        const sec = secondsOf(v);
        lines.push('| ' + v.subject + ' | ' + EXERCISES[v.exercise].name + ' | ' + QUALITY_NAMES[v.quality] + ' | ' + CAMERA_NAMES[v.camera] + ' | ' + (sec === null ? '—' : Math.floor(sec))
            + ' | ' + cells.join(' | ') + ' |');
    }
    return lines;
}
const r2 = t => t.n + ' 段裡一樣 ' + t.same + ' 段、差 1 下 ' + t.off1 + ' 段、差 2 下以上 ' + t.off2 + ' 段';

export async function main(args) {
    let out = null;
    const paths = [];
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out') out = args[++i];
        else paths.push(args[i]);
    }
    if (paths.length !== 1 || out === undefined) {
        console.error('用法：node tools/mendeley.mjs 錄製檔資料夾 [--out 報告.md]（怎麼做錄製檔見 docs/mendeley.md）');
        process.exitCode = 1;
        return;
    }
    let data;
    try {
        data = await collect(paths[0]);
    } catch (err) {
        console.error('讀不到資料夾：' + err.message);
        process.exitCode = 1;
        return;
    }
    if (!data.videos.length) {
        console.error('沒有讀到任何一段：' + (data.skipped.map(s => s.file + '（' + s.why + '）').slice(0, 5).join('、') || '資料夾是空的'));
        process.exitCode = 1;
        return;
    }
    // 站直的門檻試算：只重算側面的深蹲（網站現在的門檻就用上面算好的）
    const trials = [];
    for (const up of STAND_TRIALS) {
        trials.push({ up, videos: (await withStand(up, () => collect(paths[0], info => info.exercise === 'squat' && info.camera === 'side'))).videos });
    }
    const text = reportLines({ ...data, trials }).join('\n') + '\n';
    if (out) {
        await writeFile(out, text);
        console.log('報告存到 ' + out);
    } else {
        process.stdout.write(text);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
