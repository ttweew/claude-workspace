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
export const KINDS = ['set', 'rest', 'hold', 'sim'];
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
    }
    return { rows, skipped };
}

// 模擬的人 → 一樣的列（s 是 z）：① 整段真的用法（走過去、做、走回來），每個動作 × 手機四種高度 × 兩種距離 × 12 個方向
//   ② 站在定位一直做：步伐、深淺、快慢、前傾、兩下之間停多久、手機高低、方向都亂數（種子固定，每次跑都一樣）
// 捷徑：模擬的人只有一種身高、一種體型（tests/person.mjs）；真人的樣子靠 set、rest、hold
export const VARIED = [['lunge', 420], ['squat', 220], ['pushup', 160], ['walk', 120], ['plank', 300], ['hands', 300]];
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
        add(kind === 'walk' ? 'stand' : kind === 'hands' ? 'plank' : kind, within(windowsOfFrames(shoot(variedScript(person, kind, u, rnd), phone, seed++), w, h), 0, 99, every));
    }
    return rows;
}
// 站在定位一直做約 11 秒；walk：原地走動；plank 手肘撐、hands 手掌撐
function variedScript(person, kind, u, rnd) {
    const lying = ['pushup', 'plank', 'hands'].includes(kind), yaw = u(0, 360), back = lying ? 0.65 : 0, a = yaw * Math.PI / 180;
    const at = { x: -Math.cos(a) * back + u(-0.2, 0.2), z: u(1.8, 4) + Math.sin(a) * back, yaw };
    const sec = u(1.6, 4.5), rest = u(0, 1.2), still = rnd() < 0.35, swap = rnd() < 0.6;
    const step = { split: u(0.3, 0.95), drop: u(0.18, 0.42) }, lean = u(0, 18), deep = u(55, 118), bow = u(0.35, 0.8), bend = u(0.6, 1.15), sag = u(-0.12, 0.08);
    // 真人撐著的時候屁股會慢慢上下晃（EC3D 的棒式 3 秒裡晃身體長的 0.1～0.2 倍）：完全不動的練習題，真人的棒式認不出來
    const held = { bend: u(0, 0.12), sag: u(-0.3, 0.08), sway: u(0, 0.08) }, wobble = h => held.sag + held.sway * (2 * h - 1);
    const poses = {
        squat: h => { const knee = 174 + (deep - 174) * h; return person.squat({ knee, lean: (180 - knee) * bow }); },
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
