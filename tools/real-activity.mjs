// AI 自動辨識動作的練習題（12/23）：真人的錄製檔、模擬的人 → 一段 3 秒一筆的特徵，存成資料表（tools/train-activity.mjs --real 讀）
// 用法（在專案資料夾；錄製檔是模型對照頁存的，怎麼下載、剪片見 docs/mmfit.md、docs/mendeley.md）：
//   node tools/real-activity.mjs --sets MM-Fit 的資料夾[,資料夾] --rests 組間休息的資料夾 --clips 剪片清單.json --mendeley 資料夾 --sim --rows tools/data/activity-rows.json
//   （每一種都可以單獨跑；--sim 是加上模擬的人）
// 四種題目：
//   set  真人在做動作：MM-Fit 照作者標的開始、結束（剪片時前後各多 2 秒，不用），Mendeley 整段都是
//   rest 真人在休息：組和組之間走動、喝水、坐著、趴著，都當作「沒在做動作」（stand）；頭 2 秒（剛起身）、最後 4 秒（趴好準備）說不準，
//        只用正在趴下去、爬起來的（身體斜的角度變很多）：先蹲下、手撐地再趴下，沒看過的話會被當成深蹲
//   hold 真人撐直、站直的那一刻「定住」：伏地挺身撐直的樣子當棒式，深蹲、弓箭步站直的樣子當站著。公開資料沒有可以訓練的真人棒式
//   sim  模擬的人（tests/person.mjs）：真人的弓箭步只有 MM-Fit 一種做法（步伐很大），用模擬的補各種步伐、深淺、快慢、方向、手機高低
//   split 真人的弓箭步，只留兩腳都踩定的那一段、來回播（12/27，docs/activity.md）：變成兩腳一直前後分開的分腿蹲，深淺、快慢各換一次
//   split、和模擬的分腿蹲、手撐桌子、抬腿、從地上站起來、走路、深蹲一起「弄亂」（messy）：左右腳偶爾認反、一隻手臂亂跳，像真的骨架
//   arms 真人的深蹲、弓箭步，手換個位置（12/27）：垂著、叉腰、抱胸輪流，身體和腿不動
// EC3D、ALEX-GYM-1 的授權只能拿來評估：不在這裡，只用來考（docs/activity.md）
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRecording, needsFrameSize } from '../js/data/replay-core.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { P } from '../js/skeleton/landmarks.js';
import { ActivityMeter, ACTIVITIES, ACTIVITY_FEATURES } from '../js/analysis/activity.js';
import { repeated } from './mendeley.mjs';

const MAX_BYTES = 50e6;
export const KINDS = ['set', 'rest', 'hold', 'sim', 'split', 'arms'];
const WORKOUT = new Map([['pushups', 'pushup'], ['squats', 'squat'], ['lunges', 'lunge'], ['push_up', 'pushup'], ['squat', 'squat']]);
const SET_FILE = /^w(\d{2})_(pushups|squats|lunges)_(\d{1,6})_([AB])\.json$/;
const REST_FILE = /^(w(\d{2})_(?:pushups|squats)_(?:lead|rest|after|before|tail)_\d{1,6})_([AB])\.json$/;
const MENDELEY_FILE = /^subject_(\d{3})_(push_up|squat)_(good|bad)_(front|side|diagonal)_([AB])\.json$/;
const PAD_S = 2;                       // MM-Fit 剪片時前後多剪的
const REST_IN_S = 2, REST_OUT_S = 4, TURNING = 40;

// 一份錄製檔 → 每 0.5 秒一段 [{ t（這一段最後一格，秒）, x（特徵） }]，和網站用同一個 ActivityMeter 取
export function windowsOfFrames(frames, width, height) {
    const pipeline = new PosePipeline(), meter = new ActivityMeter(null), out = [];
    for (const f of frames) {
        const x = meter.features(pipeline.process(f.raw, f.t, width, height), f.t);
        if (x) out.push({ t: f.t / 1000, x });
    }
    return out;
}
// 整段 3 秒都在 [from, to]（秒）裡的，每 every 段取一段（一段接一段差 0.5 秒，幾乎一樣，全部都用只是變慢）
export const within = (windows, from, to, every) => windows.filter(w => w.t - 3 >= from - 0.25 && w.t <= to + 0.25).filter((_, i) => i % every === 0).map(w => w.x);

// 把最高的那一刻定住：挑那一段裡身體離地最高的 8% 那一格（最高的可能是點跳掉），前後各 8 格慢慢來回播 5 秒，留著真人自己的小晃動
//   lying：伏地挺身看肩膀離手腕多高；站著的看肩膀離腳踝多高
export function holdFrames(frames, lying) {
    const ends = lying ? [P.LEFT_WRIST, P.RIGHT_WRIST] : [P.LEFT_ANKLE, P.RIGHT_ANKLE], ok = q => !!q && q.visibility >= 0.5;
    const tall = [];
    frames.forEach((f, i) => {
        if (!f.raw || i < 60 || i >= frames.length - 60) return;
        const shoulders = [f.raw[P.LEFT_SHOULDER], f.raw[P.RIGHT_SHOULDER]], base = ends.map(k => f.raw[k]).filter(ok);
        if (shoulders.every(ok) && base.length) tall.push([base.reduce((s, q) => s + q.y, 0) / base.length - (shoulders[0].y + shoulders[1].y) / 2, i]);
    });
    if (tall.length < 60) return null;
    const at = tall.sort((a, b) => b[0] - a[0])[Math.floor(tall.length * 0.08)][1], half = 8;
    return Array.from({ length: 150 }, (_, k) => {
        const q = k / 2 % (4 * half), move = q < half ? q : q < 3 * half ? 2 * half - q : q - 4 * half;
        return { t: k * 33, raw: frames[Math.round(at + move)].raw };
    });
}

// 弓箭步踩定以後的那一段來回播 → 分腿蹲（12/27）：第 pick 下（0～1，照順序的第幾成），從兩腳都踩定、屁股最高的那一格，到往下 part 成的那一格；
//   一下 seconds 秒，一直做 9 秒。中間的格子用前後兩格補，真人自己的晃動、AI 的雜訊都留著。找不到踩定的一段是 null
const LOOP_S = 9, PLANT = 0.08, DEEP = 0.1;     // PLANT：腳踝離最低那一刻不到腿長的這麼多，算踩定；DEEP：往下不到腿長的這麼多不用
export function plantedFrames(frames, { pick = 0.4, part = 1, seconds = 3.2 } = {}) {
    const ok = q => !!q && q.visibility >= 0.5, mean = (a, b) => (a + b) / 2;
    const rows = frames.map(f => {
        const p = f.raw && [P.LEFT_HIP, P.RIGHT_HIP, P.LEFT_ANKLE, P.RIGHT_ANKLE].map(k => f.raw[k]);
        return p && p.every(ok) ? { hip: mean(p[0].y, p[1].y), leg: mean(p[2].y, p[3].y) - mean(p[0].y, p[1].y), feet: [p[2], p[3]] } : null;
    });
    const legs = rows.filter(Boolean).map(r => r.leg).sort((a, b) => a - b);
    if (legs.length < 90) return null;
    const leg = legs[Math.floor(legs.length * 0.95)], near = 30;
    // 最低的那幾格：前後 1 秒裡屁股最低，而且比 1.5 秒內最高的地方低腿長的 2 成以上
    const lows = rows.flatMap((r, i) => {
        if (!r) return [];
        const around = rows.slice(Math.max(0, i - near), i + near + 1).filter(Boolean), before = rows.slice(Math.max(0, i - 45), i).filter(Boolean);
        return around.every(x => x.hip <= r.hip) && before.length > 10 && r.hip - Math.min(...before.map(x => x.hip)) > 0.2 * leg ? [i] : [];
    }).filter((i, n, all) => !n || i - all[n - 1] > near);
    const loops = lows.flatMap(low => {
        const still = r => !r || r.feet.every((q, k) => Math.hypot(q.x - rows[low].feet[k].x, q.y - rows[low].feet[k].y) <= PLANT * leg);
        let top = low;
        while (top > 0 && low - top < 60 && still(rows[top - 1])) top--;
        // 踩定以後屁股最高的那一格（踩下去的那一刻可能還在晃）
        for (let i = top; i < low; i++) if (rows[i] && (!rows[top] || rows[i].hip < rows[top].hip)) top = i;
        return rows[top] && rows[low].hip - rows[top].hip >= DEEP * leg ? [{ top, low }] : [];
    });
    if (!loops.length) return null;
    const { top, low } = loops[Math.min(loops.length - 1, Math.floor(loops.length * pick))], goal = rows[top].hip + (rows[low].hip - rows[top].hip) * part;
    let end = top + 1;
    while (end < low && !(rows[end] && rows[end].hip >= goal)) end++;
    return Array.from({ length: LOOP_S * 30 }, (_, k) => {
        const at = top + (end - top) * (1 - Math.cos(2 * Math.PI * k / 30 / seconds)) / 2, i = Math.min(end - 1, Math.floor(at)), a = frames[i].raw, b = frames[i + 1].raw || a, w = at - i;
        return { t: k * 1000 / 30, raw: (a || b).map((q, n) => Object.fromEntries(['x', 'y', 'z', 'visibility'].map(c => [c, q[c] + ((b[n] || q)[c] - q[c]) * w]))) };
    });
}

// AI 從側面看人，常把左右腳認反、看不清楚被擋住的那隻手臂（12/27）。練習題太乾淨，真人反而認不出來
//   REHAB24-6 單數的人（只量，不拿來訓練）：側面做分腿蹲，每 10 秒認反 7～42 次，一次多半 0.1～0.3 秒、偶爾好幾秒，膝蓋和腳踝一起反；手肘 3 秒裡跳 19～66°
//   每一份抽一次：會不會認反、多常，手臂跳多大。面對手機（兩邊肩膀在畫面上分得開）不會認反
const LEG = ['KNEE', 'ANKLE', 'HEEL', 'FOOT_INDEX'].map(k => [P['LEFT_' + k], P['RIGHT_' + k]]), NARROW = 0.45;
export function messy(frames, aspect, rnd) {
    const often = rnd() < 0.7 ? 0.5 + 3.5 * rnd() : 0, shake = rnd() < 0.7 ? 0.03 + 0.17 * rnd() : 0, side = rnd() < 0.5 ? 'LEFT_' : 'RIGHT_';
    const normal = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()), wait = mean => -mean * Math.log(rnd() + 1e-12) * 1000;
    let swapped = false, next = often ? wait(1 / often) : Infinity;
    const off = [P[side + 'ELBOW'], P[side + 'WRIST']].map(k => ({ k, x: 0, y: 0 }));
    return frames.map(f => {
        if (f.t >= next) { swapped = !swapped; next = f.t + (swapped ? wait(rnd() < 0.1 ? 2.5 : 0.25) : wait(1 / often)); }
        for (const o of off) { o.x = o.x * 0.8 + 0.6 * shake * normal(); o.y = o.y * 0.8 + 0.6 * shake * normal(); }
        const r = f.raw, ls = r && r[P.LEFT_SHOULDER], rs = r && r[P.RIGHT_SHOULDER], lh = r && r[P.LEFT_HIP], rh = r && r[P.RIGHT_HIP];
        if (!ls || !rs || !lh || !rh) return f;
        const torso = Math.hypot((ls.x + rs.x - lh.x - rh.x) / 2 * aspect, (ls.y + rs.y - lh.y - rh.y) / 2), raw = r.map(q => ({ ...q }));
        for (const o of off) if (shake) raw[o.k] = { ...raw[o.k], x: raw[o.k].x + o.x * torso / aspect, y: raw[o.k].y + o.y * torso };
        if (swapped && Math.abs(ls.x - rs.x) * aspect < NARROW * torso) for (const [a, b] of LEG) [raw[a], raw[b]] = [raw[b], raw[a]];
        return { ...f, raw };
    });
}

// 真人的深蹲、弓箭步，手換個位置（12/27）：手放哪裡不影響是哪個動作，可是公開資料的人大多把手往前伸，手垂著蹲的人就常常認不出來（MM-Fit w17）
//   身體、腿、AI 的雜訊都是真人的，只有手肘、手腕照肩膀和屁股重放，再加一點晃動。單位是這份錄影最長的軀幹（前傾時在畫面上會變短，不能用當下的）
//   看得到兩邊肩膀（面對手機）時手肘往外；側面時叉腰的手肘往後、抱胸的手往前
export const ARMS = ['垂著', '叉腰', '抱胸'];
export function rearm(frames, how, aspect, rnd) {
    const mid = (r, name) => { const a = r[P['LEFT_' + name]], b = r[P['RIGHT_' + name]]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const seen = frames.filter(f => f.raw), middle = list => list.sort((a, b) => a - b)[list.length >> 1];
    if (!seen.length) return null;
    const torsos = seen.map(({ raw }) => { const s = mid(raw, 'SHOULDER'), h = mid(raw, 'HIP'); return Math.hypot((s.x - h.x) * aspect, s.y - h.y); }).sort((a, b) => a - b);
    const T = torsos[Math.floor(torsos.length * 0.95)], ahead = middle(seen.map(({ raw }) => mid(raw, 'FOOT_INDEX').x - mid(raw, 'HEEL').x)) >= 0 ? 1 : -1;
    const normal = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()), size = 0.02 + 0.06 * rnd();
    const drift = { LEFT: [0, 0, 0, 0], RIGHT: [0, 0, 0, 0] }, tilt = { LEFT: 0.12 * rnd() - 0.04, RIGHT: 0.12 * rnd() - 0.04 };
    // 手肘、手腕離肩膀多遠 [往右, 往下]：out 這邊的肩膀離中間多遠、hip 這邊的屁股離肩膀多遠、mine 兩邊屁股中間離肩膀中間多遠
    const place = {
        垂著: ({ out, lean }) => [[out * 0.15 + lean * 0.6 * T, 0.56 * T], [out * 0.2 + lean * 1.1 * T, 1.06 * T]],
        叉腰: ({ out, hip }) => { const away = Math.abs(out) > 0.12 * T ? Math.sign(out) : -ahead; return [[hip[0] / 2 + away * 0.34 * T, hip[1] / 2], [hip[0] + away * 0.06 * T, hip[1] - 0.08 * T]]; },
        抱胸: ({ out, mine }) => { const front = Math.abs(out) > 0.12 * T ? 0 : ahead * T; return [[out * 0.2 + mine[0] * 0.55 + front * 0.12, mine[1] * 0.6], [-out * 0.9 + mine[0] * 0.35 + front * 0.2, mine[1] * 0.35]]; }
    }[how];
    return frames.map(f => {
        if (!f.raw) return f;
        const raw = f.raw.map(q => ({ ...q })), s0 = mid(raw, 'SHOULDER'), h0 = mid(raw, 'HIP');
        for (const side of ['LEFT', 'RIGHT']) {
            const s = raw[P[side + '_SHOULDER']], h = raw[P[side + '_HIP']], w = drift[side];
            w.forEach((v, i) => { w[i] = v * 0.9 + 0.44 * size * normal(); });
            const at = place({ out: (s.x - s0.x) * aspect, hip: [(h.x - s.x) * aspect, h.y - s.y], mine: [(h0.x - s0.x) * aspect, h0.y - s0.y], lean: tilt[side] });
            ['_ELBOW', '_WRIST'].forEach((k, i) => { const q = raw[P[side + k]]; raw[P[side + k]] = { ...q, x: s.x + (at[i][0] + w[2 * i] * T) / aspect, y: s.y + at[i][1] + w[2 * i + 1] * T, visibility: Math.max(q.visibility, 0.7) }; });
        }
        return { ...f, raw };
    });
}

async function readRecording(path) {
    const st = await stat(path);
    if (!st.isFile() || st.size > MAX_BYTES) throw new Error('不是檔案或太大');
    const parsed = parseRecording(await readFile(path, 'utf8'));
    if (needsFrameSize(parsed.meta) || !parsed.frames.length) throw new Error('沒有記錄畫面大小或沒有骨架');
    return parsed;
}

// 剪片清單（休息的片段）：[{ name, a（這一片從錄影的第幾秒開始）, rest: [休息開始, 休息結束]（錄影的第幾秒） }] → 檔名 → [開始, 結束]（這一片的第幾秒）
export function restSpans(text) {
    const list = JSON.parse(text), out = new Map(), num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
    if (!Array.isArray(list)) throw new Error('剪片清單要是陣列');
    for (const c of list) {
        if (!c || typeof c.name !== 'string' || !num(c.a) || !Array.isArray(c.rest) || !c.rest.every(num) || c.rest.length !== 2) throw new Error('剪片清單的格式不對');
        out.set(c.name, [c.rest[0] - c.a, c.rest[1] - c.a]);
    }
    return out;
}

// 每一組弓箭步改成幾種分腿蹲：深的、淺的、慢的（REHAB24-6 的人 3 秒裡屁股上下只動 MM-Fit 的一半）
export const SPLITS = [{ pick: 0.25, part: 1, seconds: 3.2 }, { pick: 0.5, part: 0.55, seconds: 4 }, { pick: 0.75, part: 0.75, seconds: 5.5 }];
// 真人的錄製檔 → { rows: [{ s（誰：MM-Fit 的錄影 m00、Mendeley 的人 s001）, y（YOLO 錄的 1，MediaPipe 0）, k（哪一種題目）, l（答案）, x（特徵） }], skipped }
// every：每幾段取一段（6 是一段接一段、不重疊；12/23 試過取密三倍，沒看過的人一樣準，只是資料表變大）
export async function realRows({ sets = [], rests = null, clips = null, mendeley = null }, { every = 6 } = {}) {
    const rows = [], skipped = [], jobs = [];
    for (const dir of sets) for (const name of await readdir(dir)) {
        const m = SET_FILE.exec(name);
        if (m) jobs.push({ path: join(dir, name), name, s: 'm' + m[1], y: m[4] === 'B' ? 1 : 0, k: 'set', l: WORKOUT.get(m[2]), pad: PAD_S, hold: true });
    }
    const spans = clips ? restSpans(await readFile(clips, 'utf8')) : new Map();
    for (const name of rests ? await readdir(rests) : []) {
        const m = REST_FILE.exec(name);
        if (m && spans.has(m[1])) jobs.push({ path: join(rests, name), name, s: 'm' + m[2], y: m[3] === 'B' ? 1 : 0, k: 'rest', l: 'stand', span: spans.get(m[1]) });
    }
    for (const name of mendeley ? await readdir(mendeley) : []) {
        const m = MENDELEY_FILE.exec(name);
        if (!m) continue;
        const wrong = repeated({ subject: 's' + m[1], exercise: m[2], quality: m[3], camera: m[4] });
        if (wrong) skipped.push({ file: name, why: wrong });
        else jobs.push({ path: join(mendeley, name), name, s: 's' + m[1], y: m[5] === 'B' ? 1 : 0, k: 'set', l: WORKOUT.get(m[2]), pad: 0, hold: m[3] === 'good' });
    }
    jobs.sort((a, b) => a.name.localeCompare(b.name));
    for (const j of jobs) {
        let p;
        try {
            p = await readRecording(j.path);
        } catch (err) {
            skipped.push({ file: j.name, why: err.message });
            continue;
        }
        const W = p.meta.videoWidth, H = p.meta.videoHeight, end = p.frames[p.frames.length - 1].t / 1000;
        const [from, to] = j.span ? [j.span[0] + REST_IN_S, j.span[1] - REST_OUT_S] : [j.pad, end - j.pad];
        const add = (k, l, list) => list.forEach(x => rows.push({ s: j.s, y: j.y, k, l, x }));
        const windows = windowsOfFrames(p.frames, W, H);
        add(j.k, j.l, within(windows, from, to, every));
        if (j.span) add('rest', 'stand', [[j.span[0], from + 3], [to - 3, j.span[1]]].flatMap(([a, b]) => within(windows, a, b, 1)).filter(x => x.tiltRange >= TURNING).filter((_, i) => i % 4 === 0));
        const still = j.hold ? holdFrames(p.frames, j.l === 'pushup') : null;
        if (still) add('hold', j.l === 'pushup' ? 'plank' : 'stand', within(windowsOfFrames(still, W, H), 0, 9, 3).slice(0, 1));
        // 手換位置的只取一半（每 2 段取 1 段）：全部都用的話，深蹲會比別的動作多太多
        const again = j.k === 'set' && j.l !== 'pushup' ? rearm(p.frames, ARMS[rows.length % ARMS.length], W / H, random(rows.length + 7)) : null;
        if (again) add('arms', j.l, within(windowsOfFrames(again, W, H), from, to, every * 2));
        if (j.l === 'lunge') for (const how of SPLITS) {
            const loop = plantedFrames(p.frames, how);
            if (loop) add('split', 'lunge', within(windowsOfFrames(messy(loop, W / H, random(rows.length + 1)), W, H), 0, LOOP_S, every));
        }
    }
    return { rows, skipped };
}

// 模擬的人 → 一樣的列（s 是 z）：① 整段真的用法（走過去、做、走回來），每個動作 × 手機四種高度 × 兩種距離 × 12 個方向
//   ② 站在定位一直做：步伐、深淺、快慢、前傾、兩下之間停多久、手機高低、方向都亂數（種子固定，每次跑都一樣）
// 捷徑：模擬的人只有一種身高、一種體型（tests/person.mjs）；真人的樣子靠 set、rest、hold
//   12/27 加三種（docs/activity.md「分腿蹲、手撐桌子」）：split 分腿蹲（兩腳從頭到尾一前一後，蹲得淺、做得慢、手叉腰或抱胸）、
//     desk 手撐在桌子、椅子上的伏地挺身、raise 站著抬腿（不是四個動作，答案是休息：不加的話，練過分腿蹲的 AI 會把抬腿認成弓箭步）
//     getup 單膝跪著站起來（答案是休息）：練過分腿蹲的 AI，會把做完伏地挺身站起來那一下認成弓箭步（模擬的人 96 種放法有 34 種）
//   棒式（plank 手肘撐、hands 手撐直）300 → 440 份：別的題目補多了，棒式的比例被稀釋，真人的棒式就比較認不出來
export const VARIED = [['lunge', 420], ['squat', 220], ['pushup', 160], ['walk', 120], ['plank', 440], ['hands', 440], ['split', 300], ['desk', 200], ['raise', 240], ['getup', 200]];
export async function simRows({ every = 6, varied = VARIED, distances = [2, 3.5], turn = 30 } = {}) {
    const person = await import('../tests/person.mjs'), rows = [];
    const add = (l, list) => list.forEach(x => rows.push({ s: 'z', y: 0, k: 'sim', l, x }));
    const shoot = (script, phone, seed) => parseRecording(JSON.stringify(person.film(script, phone, { seed, workout: 'free' }))).frames;
    const { w, h } = person.FRAME, phones = Object.values(person.PHONES);
    let seed = 100;
    for (const id of ['squat', 'lunge', 'pushup', 'plank']) for (const phone of phones) for (const d of distances) for (let yaw = 0; yaw < 360; yaw += turn) {
        const lying = id === 'pushup' || id === 'plank', bent = lying ? (seed % 3) * 0.8 : 0;
        const script = person.session(id, { d, yaw, n: id === 'plank' ? 1 : 4, bent }), n = script.length;
        // 前 5 步是按開始、轉身、走過去、轉身、站好；最後 4 步是站好、轉身、走回來、站著；中間趴下去、起身的那幾步不用
        const before = 5 + (lying ? (bent ? 5 : 3) : 0), after = 4 + (lying ? (bent ? 4 : 2) : 0), ends = [];
        script.reduce((t, [sec]) => (ends.push(t + sec), t + sec), 0);
        const windows = windowsOfFrames(shoot(script, phone, seed++), w, h);
        add('stand', within(windows, 0, ends[4], every));
        add(id, within(windows, ends[before - 1], ends[n - after - 1], every));
        add('stand', within(windows, ends[n - 5], ends[n - 1], every));
        // 正在趴下去、爬起來（真的在做的還不到 1 秒）：還沒開始、已經做完，都是「沒在做動作」
        if (lying) {
            const share = (w, a, b) => Math.max(0, Math.min(w.t, b) - Math.max(w.t - 3, a)), reps = [ends[before - 1], ends[n - after - 1]];
            const moving = w => share(w, ends[4], reps[0]) + share(w, reps[1], ends[n - 5]);
            add('stand', windows.filter(w => moving(w) >= 0.5 && share(w, ...reps) <= 1).filter((_, i) => i % 6 === 0).map(w => w.x));
        }
    }
    let r = 12345;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, u = (a, b) => a + (b - a) * rnd();
    for (const [kind, count] of varied) for (let i = 0; i < count; i++) {
        const phone = phones[Math.floor(rnd() * phones.length)];
        const frames = shoot(variedScript(person, kind, u, rnd), phone, seed++), upright = ['split', 'walk', 'squat', 'desk', 'raise', 'getup'].includes(kind);
        add({ walk: 'stand', hands: 'plank', split: 'lunge', desk: 'pushup', raise: 'stand', getup: 'stand' }[kind] || kind, within(windowsOfFrames(upright ? messy(frames, w / h, rnd) : frames, w, h), 0, 99, every));
    }
    return rows;
}
// 分腿蹲約 11 秒（12/27）：low 是兩下之間回到多高（0 是最高）、hold 停在下面幾秒
function splitScript(person, u, rnd) {
    // 只練側面、斜著拍的（離側面 60° 以內）：面對手機時兩腳一前一後看起來和深蹲一樣，練了反而把深蹲認成弓箭步
    const at = { x: u(-0.2, 0.2), z: u(1.8, 4), yaw: u(-60, 60) + (rnd() < 0.5 ? 180 : 0) }, sec = u(2, 6), low = rnd() < 0.5 ? u(0, 0.3) : 0;
    const hold = rnd() < 0.4 ? u(0.2, 1.2) : 0, rest = rnd() < 0.5 ? u(0.1, 1) : 0;      // 最低、最高停多久
    const how = { split: u(0.45, 1), drop: u(0.08, 0.4), lean: u(0, 15), push: u(0, 0.1), front: rnd() < 0.5 ? 'LEFT' : 'RIGHT', hands: [null, '叉腰', '抱胸', '往前'][Math.floor(rnd() * 4)] };
    const pose = h => ({ pose: person.lunge({ ...how, u: low + (1 - low) * h }), ...at }), script = [];
    for (let i = 0; i < Math.ceil(11 / (sec + hold + rest)); i++) script.push([sec / 2, q => pose(person.ease(q))], [Math.max(0.05, hold), () => pose(1)], [sec / 2, q => pose(1 - person.ease(q))], [Math.max(0.05, rest), () => pose(0)]);
    return script;
}
// 手撐在桌子、椅子上的伏地挺身（12/27，js/analysis/incline.js）：高度、快慢、深淺、兩下之間停多久都亂數。面對手機看不出身體是斜的，也不練
function deskScript(person, u, rnd) {
    const yaw = u(-60, 60) + (rnd() < 0.5 ? 180 : 0), a = yaw * Math.PI / 180, at = { x: -Math.cos(a) * 0.4 + u(-0.2, 0.2), z: u(1.8, 4) + Math.sin(a) * 0.4, yaw };
    const sec = u(1.6, 5), hold = rnd() < 0.3 ? u(0.2, 1) : 0, rest = rnd() < 0.5 ? u(0.1, 1.2) : 0, how = { desk: u(0.35, 0.9), low: u(0.3, 0.45), sag: u(-0.12, 0.08) }, deep = u(0.5, 1);
    const pose = h => ({ pose: person.pushup({ ...how, bend: deep * h }), ...at }), script = [];
    for (let i = 0; i < Math.ceil(11 / (sec + hold + rest)); i++) script.push([sec / 2, q => pose(person.ease(q))], [Math.max(0.05, hold), () => pose(1)], [sec / 2, q => pose(1 - person.ease(q))], [Math.max(0.05, rest), () => pose(0)]);
    return script;
}
// 站著抬腿、拉大腿、踏步（12/27）：答案是休息。兩腳也是一前一後、一直在動，只練分腿蹲會把它們認成弓箭步
function raiseScript(person, u, rnd) {
    const at = { x: u(-0.2, 0.2), z: u(1.8, 4), yaw: u(0, 360) }, sec = u(1, 4), hold = rnd() < 0.4 ? u(0.2, 2) : 0, rest = rnd() < 0.5 ? u(0.1, 1.2) : 0, swap = rnd() < 0.4;
    const way = ['前', '旁', '後', '拉', '踏'][Math.floor(rnd() * 5)], high = way === '踏' ? u(40, 95) : u(15, 75), first = rnd() < 0.5 ? 0 : 1, script = [];
    for (let i = 0; i < Math.ceil(11 / (sec + hold + rest)); i++) {
        const pose = h => ({ pose: person.raise({ u: h, way, high, side: ['LEFT', 'RIGHT'][(first + (swap ? i : 0)) % 2] }), ...at });
        script.push([sec / 2, q => pose(person.ease(q))], [Math.max(0.05, hold), () => pose(1)], [sec / 2, q => pose(1 - person.ease(q))], [Math.max(0.05, rest), () => pose(0)]);
    }
    return script;
}
// 從地上站起來、跪下去（12/27）：答案是休息。伏地挺身、棒式做完一定會單膝跪著站起來，那一刻和弓箭步最低的時候一樣，可是只有一次
function getupScript(person, u, rnd) {
    const at = { x: u(-0.2, 0.2), z: u(1.8, 4), yaw: u(0, 360) }, front = rnd() < 0.5 ? 'LEFT' : 'RIGHT', hand = rnd() < 0.5, lean = u(0, 35), hold = [u(0.2, 2.5), u(0.2, 1.5), u(2.5, 5)];
    const low = person.kneel({ lean: u(0, 15) }), half = person.kneel({ front, lean, hand }), up = person.lunge({ u: 0, step: u(0.4, 1), split: u(0.4, 0.7), front }), stand = person.squat({ knee: 176, hands: '垂著' }), amble = rnd() < 0.5;
    const move = (a, b, sec) => [sec, q => ({ pose: person.between(a, b, person.ease(q)), ...at })], stay = (p, sec) => [sec, () => ({ pose: p, ...at })];
    const rise = [...(rnd() < 0.6 ? [stay(low, hold[0]), move(low, half, u(0.4, 1.2))] : []), stay(half, hold[1]), move(half, up, u(0.5, 1.3)), move(up, stand, u(0.3, 0.8))];
    const after = amble ? [hold[2], q => ({ pose: person.walk(q * 6 * hold[2], 0.5), ...at })] : stay(stand, hold[2]);
    // 一半站起來就好，一半再跪回去
    return rnd() < 0.5 ? [...rise, after, stay(stand, 3)] : [...rise, after, move(stand, up, u(0.4, 0.9)), move(up, half, u(0.6, 1.4)), stay(half, u(0.5, 3))];
}
// 站在定位一直做約 11 秒；walk：原地走動；plank 手肘撐、hands 手掌撐
function variedScript(person, kind, u, rnd) {
    if (kind === 'split') return splitScript(person, u, rnd);
    if (kind === 'desk') return deskScript(person, u, rnd);
    if (kind === 'raise') return raiseScript(person, u, rnd);
    if (kind === 'getup') return getupScript(person, u, rnd);
    const lying = ['pushup', 'plank', 'hands'].includes(kind), yaw = u(0, 360), back = lying ? 0.65 : 0, a = yaw * Math.PI / 180;
    const at = { x: -Math.cos(a) * back + u(-0.2, 0.2), z: u(1.8, 4) + Math.sin(a) * back, yaw };
    const sec = u(1.6, 4.5), rest = rnd() < 0.3 ? u(1.2, 3) : u(0, 1.2), still = rnd() < 0.35, swap = rnd() < 0.6;
    const hands = [null, '垂著', '叉腰', '抱胸', '往前'][Math.floor(rnd() * 5)], stance = u(0.07, 0.24);
    const step = { split: u(0.3, 0.95), drop: u(0.18, 0.42) }, lean = u(0, 18), deep = u(55, 118), bow = u(0.35, 0.8), bend = u(0.6, 1.15), sag = u(-0.12, 0.08);
    // 真人撐著的時候屁股會慢慢上下晃（EC3D 的棒式 3 秒裡晃身體長的 0.1～0.2 倍）：完全不動的練習題，真人的棒式認不出來
    const held = { bend: u(0, 0.12), sag: u(-0.3, 0.08), sway: u(0, 0.08) }, wobble = h => held.sag + held.sway * (2 * h - 1);
    const poses = {
        // 手往前伸、垂著、叉腰、抱胸，站窄站寬都有（12/27）：以前只有手往前伸、站寬，手垂著又站得窄的真人認不出來（MM-Fit w17）
        squat: h => { const knee = 174 + (deep - 174) * h; return person.squat({ knee, lean: (180 - knee) * bow, hands, stance }); },
        // still：兩腳一直一前一後（分腿蹲）；swap：左右腳輪流
        lunge: (h, i) => person.lunge({ u: h, step: still ? 1 : h, front: swap && i % 2 ? 'LEFT' : 'RIGHT', ...step, lean: lean * h }),
        pushup: h => person.pushup({ bend: h * bend, sag }), plank: h => person.plank({ sag: wobble(h) }), hands: h => person.pushup({ bend: held.bend, sag: wobble(h) })
    };
    const script = [];
    for (let i = 0; i < Math.ceil(11 / (sec + rest)); i++) {
        const pose = kind === 'walk' ? q => person.walk(q * 6 * sec, still ? 0.02 : 0.5) : q => poses[kind](person.hump(q), i);
        script.push([sec, q => ({ pose: pose(q), ...at })], [Math.max(0.05, rest), () => ({ pose: pose(0), ...at })]);
    }
    return script;
}

// 亂數（種子固定，每次跑都一樣）
const random = seed => { let r = seed % 2147483646 + 1; return () => (r = (r * 16807) % 2147483647) / 2147483647; };

// ---------- 存成資料表 ----------
export const SOURCE = 'MM-Fit（D. Strömbäck, S. Huang, V. Radu, IMWUT 4(4), 2020）的影片 https://zenodo.org/records/7672767、'
    + 'Mendeley Data「A Multi-View Raw Video Dataset of Seven Fitness Exercises with Good/Bad Form Labels」https://data.mendeley.com/datasets/kgbb3yn47p/3（都是 CC BY 4.0）；'
    + '用網站的算法量的數字，沒有影像、沒有骨架；k 是 sim 的是模擬的人，不是真人（tools/real-activity.mjs、docs/activity.md）';
export const rowsTable = rows => ({ source: SOURCE, version: 1, features: ACTIVITY_FEATURES, rows: rows.map(r => [r.s, r.y, KINDS.indexOf(r.k), ACTIVITIES.indexOf(r.l), ...ACTIVITY_FEATURES.map(f => r.x[f])]) });

// 資料表 → 列；外面來的檔案可能被改過：特徵的順序、每一筆的樣子都比對，不對就整份不用（丟出原因）
const WHO = /^(m\d{2}|s\d{3}|z)$/, num = v => v === null || (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6);
export function readRowsTable(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error('不是 JSON');
    }
    if (!data || typeof data !== 'object' || data.version !== 1 || !Array.isArray(data.rows) || !data.rows.length || data.rows.length > 200000) throw new Error('不是 tools/real-activity.mjs 存的資料表');
    if (!Array.isArray(data.features) || data.features.join() !== ACTIVITY_FEATURES.join()) throw new Error('特徵和 activity.js 的不一樣：要重新產生');
    return data.rows.map((r, i) => {
        if (!Array.isArray(r) || r.length !== 4 + ACTIVITY_FEATURES.length || typeof r[0] !== 'string' || !WHO.test(r[0]) || !(r[1] === 0 || r[1] === 1)
            || !KINDS[r[2]] || !ACTIVITIES[r[3]] || !r.slice(4).every(num)) throw new Error('第 ' + (i + 1) + ' 筆的格式不對');
        return { s: r[0], y: r[1], k: KINDS[r[2]], l: ACTIVITIES[r[3]], x: Object.fromEntries(ACTIVITY_FEATURES.map((f, n) => [f, r[4 + n]])) };
    });
}
// 每一種題目、每一種答案各幾筆（印出來看）
export function countRows(rows) {
    const out = {};
    for (const r of rows) (out[r.k] ??= {})[r.l] = (out[r.k][r.l] || 0) + 1;
    return out;
}

async function main(args) {
    const dirs = {}, list = t => String(t || '').split(',').filter(Boolean);
    let out = null, every = 6, sim = false;
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--sets') dirs.sets = list(args[++i]);
        else if (args[i] === '--rests') dirs.rests = args[++i];
        else if (args[i] === '--clips') dirs.clips = args[++i];
        else if (args[i] === '--mendeley') dirs.mendeley = args[++i];
        else if (args[i] === '--sim') sim = true;
        else if (args[i] === '--every') every = Number(args[++i]);
        else if (args[i] === '--rows') out = args[++i];
    }
    if (!out || !(dirs.sets || dirs.rests || dirs.mendeley || sim) || !(Number.isInteger(every) && every > 0)) {
        console.error('用法：node tools/real-activity.mjs --sets 資料夾[,資料夾] --rests 資料夾 --clips 剪片清單.json --mendeley 資料夾 --sim --rows 輸出.json');
        process.exitCode = 1;
        return;
    }
    const { rows, skipped } = await realRows(dirs, { every });
    if (sim) rows.push(...await simRows({ every: every * 2 }));   // 模擬的人很規律，取疏一點
    await writeFile(out, JSON.stringify(rowsTable(rows)).replaceAll('],["', '],\n["') + '\n');
    console.log(rows.length + ' 筆存到 ' + out + (skipped.length ? '；跳過 ' + skipped.length + ' 個檔案' : '') + '\n' + JSON.stringify(countRows(rows)));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
