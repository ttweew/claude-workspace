// ④ 試作：Mendeley 做對的真人（側面、MediaPipe）＋ 用真人做出來的錯誤 → 幾種訓練法，每次留一位當測試
//   做出來的錯誤（只在做的時候改，站直不改：站直時網站會校正手機傾斜，前傾會被當成手機歪掉）：
//   深蹲：上身往前多轉 deg°（lean）、腳跟往上 heel 倍小腿長（heel）；伏地挺身：髖往下、往上（sag、pike）
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const [mendeleyDir, R, cacheFile] = process.argv.slice(2);
const { parseRecording, analyzeRecording } = await import(R + '/js/data/replay-core.js');
const { datasetRows } = await import(R + '/js/data/dataset.js');
const { trainModel, predictModel } = await import(R + '/js/analysis/forest.js');
const { rulePrediction, score, addScores, ratio } = await import(R + '/tools/evaluate.mjs');
const { buildDataset } = await import(R + '/tools/dataset.mjs');
const { syntheticSubject } = await import(R + '/tests/synthetic-sets.mjs');

const ang = (a, b, c) => { const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y]; const d = Math.hypot(...v1) * Math.hypot(...v2); return d ? Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / d))) * 180 / Math.PI : 180; };
const px = (p, W, H) => ({ x: p.x * W, y: p.y * H });
const clamp01 = v => Math.max(0, Math.min(1, v));
function minKnee(raw, W, H) { return Math.min(ang(px(raw[23], W, H), px(raw[25], W, H), px(raw[27], W, H)), ang(px(raw[24], W, H), px(raw[26], W, H), px(raw[28], W, H))); }
function facing(parsed) {
    let s = 0;
    for (const f of parsed.frames) if (f.raw) { const side = f.raw[31].visibility + f.raw[29].visibility >= f.raw[32].visibility + f.raw[30].visibility ? [29, 31] : [30, 32]; s += Math.sign(f.raw[side[1]].x - f.raw[side[0]].x); }
    return s >= 0 ? 1 : -1;
}
const edit = (parsed, fn) => ({ ...parsed, frames: parsed.frames.map(f => ({ ...f, raw: f.raw ? fn(f.raw) : f.raw })) });
function lean(parsed, deg) {
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight, dir = facing(parsed);
    return edit(parsed, raw => {
        const k = clamp01((160 - minKnee(raw, W, H)) / 40), th = dir * deg * k * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
        const hx = (raw[23].x + raw[24].x) / 2 * W, hy = (raw[23].y + raw[24].y) / 2 * H;
        return raw.map((p, j) => { if (j > 22) return p; const dx = p.x * W - hx, dy = p.y * H - hy; return { ...p, x: (hx + c * dx - s * dy) / W, y: (hy + s * dx + c * dy) / H }; });
    });
}
function heel(parsed, frac) {
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
    return edit(parsed, raw => {
        const k = clamp01((160 - minKnee(raw, W, H)) / 40);
        const shank = Math.hypot((raw[25].x - raw[27].x) * W, (raw[25].y - raw[27].y) * H);
        return raw.map((p, j) => (j === 29 || j === 30 ? { ...p, y: p.y - frac * k * shank / H } : p));
    });
}
function hips(parsed, frac) {   // 正：往下（塌腰）、負：往上（屁股翹）；身體橫躺的格子才改
    const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
    return edit(parsed, raw => {
        const sh = { x: (raw[11].x + raw[12].x) / 2 * W, y: (raw[11].y + raw[12].y) / 2 * H }, an = { x: (raw[27].x + raw[28].x) / 2 * W, y: (raw[27].y + raw[28].y) / 2 * H };
        const len = Math.hypot(an.x - sh.x, an.y - sh.y);
        if (!(len > 1) || Math.abs(an.y - sh.y) > Math.abs(an.x - sh.x)) return raw;
        let nx = -(an.y - sh.y) / len, ny = (an.x - sh.x) / len; if (ny < 0) { nx = -nx; ny = -ny; }
        return raw.map((p, j) => (j === 23 || j === 24 ? { ...p, x: p.x + frac * len * nx / W, y: p.y + frac * len * ny / H } : p));
    });
}

const AUG = { squat: [['lean', p => lean(p, 35)], ['heel', p => heel(p, 0.3)]], pushup: [['sag', p => hips(p, 0.12)], ['pike', p => hips(p, -0.12)]] };
let rows;
try { rows = JSON.parse(await readFile(cacheFile, 'utf8')); console.error('cache', rows.length); } catch { rows = null; }
if (!rows) {
    rows = [];
    const files = (await readdir(mendeleyDir)).filter(f => /^subject_\d+_(squat|push_up)_good_side_A\.json$/.test(f)).sort();
    for (const f of files) {
        const subject = 'm' + f.match(/^subject_(\d+)/)[1], workout = f.includes('squat') ? 'squat' : 'pushup';
        const parsed = parseRecording(await readFile(join(mendeleyDir, f), 'utf8'));
        const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
        for (const [condition, make] of [['good', p => p], ...AUG[workout]]) {
            const r = await analyzeRecording(make(parsed), W, H, { workout });
            rows.push(...datasetRows({ subject, workout, condition, name: condition }, r.reps, { file: f + ':' + condition }));
        }
        console.error(f, rows.length);
    }
    await writeFile(cacheFile, JSON.stringify(rows));
}
// ALEX-GYM-1（只拿來測）：教練評「腳掌整個貼地」→ 腳跟離地（沒做到）或做對（做到）；剛好數到 1 下的
const alexRows = [];
if (process.argv[5]) {
    const T = await import(R + '/tools/alexgym.mjs');
    const res = await T.analyzeExercise(process.argv[5], T.EXERCISES[0]);
    for (const r of res.results) {
        if (!Array.isArray(r.items) || r.items.length !== 1) continue;
        const lab = r.labels.heel;
        if (lab !== 'ok' && lab !== 'bad') continue;
        alexRows.push(...datasetRows({ subject: 'alex' + r.video, workout: 'squat', condition: lab === 'bad' ? 'heel' : 'good', name: '' }, r.items));
    }
    console.error('alex rows', alexRows.length);
}
// Zenodo（只拿來測）：標準 → 做對、早安式 → 前傾；剛好數到 1 下、看角度數的（正面數的沒有特徵）
const extRows = { zenodo: [], ec3d: [] };
if (process.argv[6]) {
    const Z = await import(R + '/tools/zenodo-squat.mjs');
    const { results } = await Z.analyzeFolder(process.argv[6]);
    for (const r of results) {
        if (!r.info.truth || r.items.length !== 1 || r.items[0].front) continue;
        extRows.zenodo.push(...datasetRows({ subject: 'z' + r.subject, workout: 'squat', condition: r.info.truth, name: '' }, r.items));
    }
}
if (process.argv[7]) {
    const E = await import(R + '/tools/ec3d.mjs');
    const data = JSON.parse(await readFile(process.argv[7], 'utf8'));
    const { results } = await E.analyzeAll(data.sequences);
    for (const r of results) if (r.exercise === 'SQUAT' && r.label === 1 && r.items.length === 1) extRows.ec3d.push(...datasetRows({ subject: 'e' + r.subject, workout: 'squat', condition: 'good', name: '' }, r.items));
}
console.error('ext rows zenodo', extRows.zenodo.length, 'ec3d', extRows.ec3d.length);
const extLine = predict => {
    const z = extRows.zenodo, e = extRows.ec3d;
    const zg = z.filter(r => r.condition === 'good'), zl = z.filter(r => r.condition === 'lean');
    return ` | Zenodo good→good ${zg.filter(r => predict(r) === 'good').length}/${zg.length}, lean caught ${zl.filter(r => predict(r) === 'lean').length}/${zl.length} | EC3D good→good ${e.filter(r => predict(r) === 'good').length}/${e.length}`;
};
const synTrain = (await buildDataset(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].flatMap(s => syntheticSubject(s)))).rows;
const synTest = (await buildDataset(['I', 'J', 'K'].flatMap(s => syntheticSubject(s)))).rows;
const of = (rs, w) => rs.filter(r => r.workout === w);
const VARIANTS = [
    ['只有火柴人（網站現在的）', (w, real) => of(synTrain, w)],
    ['火柴人＋真人做對', (w, real) => of(synTrain, w).concat(of(real, w).filter(r => r.condition === 'good'))],
    ['火柴人＋真人做對＋用真人做出來的錯', (w, real) => of(synTrain, w).concat(of(real, w))],
    ['只用真人（做對＋做出來的錯）', (w, real) => of(real, w)]
];
for (const w of ['squat', 'pushup']) {
    const all = of(rows, w), subjects = [...new Set(all.map(r => r.subject))].sort();
    console.log('\n==', w, 'subjects', subjects.length, 'rows', all.length, Object.entries(all.reduce((a, r) => (a[r.condition] = (a[r.condition] || 0) + 1, a), {})).map(e => e.join(' ')).join(', '));
    const rulesScores = [];
    for (const [name, train] of VARIANTS) {
        const per = [];
        for (const s of subjects) {
            const model = trainModel(w, train(w, all.filter(r => r.subject !== s)));
            const te = all.filter(r => r.subject === s);
            per.push(score(te, te.map(r => predictModel(model, r.features).label)));
            if (name === VARIANTS[0][0]) rulesScores.push(score(te, te.map(rulePrediction)));
        }
        const t = addScores(per);
        t.perClass = {};
        for (const s of per) for (const [c, v] of Object.entries(s.perClass)) { const o = t.perClass[c] || (t.perClass[c] = { hit: 0, n: 0 }); o.hit += v.hit; o.n += v.n; }
        t.perClass = Object.fromEntries(Object.entries(t.perClass).map(([c, v]) => [c, Math.round(v.hit / v.n * 100) + '%']));
        const synModel = trainModel(w, train(w, all));
        const st = of(synTest, w), ss = score(st, st.map(r => predictModel(synModel, r.features).label));
        let ext = '';
        if (w === 'squat' && alexRows.length) {
            const pred = alexRows.map(r => predictModel(synModel, r.features).label);
            const bad = alexRows.map((r, i) => [r, pred[i]]).filter(([r]) => r.condition === 'heel'), ok = alexRows.map((r, i) => [r, pred[i]]).filter(([r]) => r.condition === 'good');
            ext = ` | ALEX heel: caught ${bad.filter(([, p]) => p === 'heel').length}/${bad.length}, flat→heel ${ok.filter(([, p]) => p === 'heel').length}/${ok.length}, flat→good ${ok.filter(([, p]) => p === 'good').length}/${ok.length}`;
        }
        if (w === 'squat') ext += extLine(r => predictModel(synModel, r.features).label);
        console.log(name.padEnd(22), 'real kind', ratio(t.kind, t.n), JSON.stringify(t.perClass), '| syn IJK', ratio(ss.kind, ss.n) + ext);
    }
    const rt = addScores(rulesScores);
    rt.perClass = {};
    for (const s of rulesScores) for (const [c, v] of Object.entries(s.perClass)) { const o = rt.perClass[c] || (rt.perClass[c] = { hit: 0, n: 0 }); o.hit += v.hit; o.n += v.n; }
    let ext = '';
    if (w === 'squat' && alexRows.length) {
        const bad = alexRows.filter(r => r.condition === 'heel'), ok = alexRows.filter(r => r.condition === 'good');
        ext = ` | ALEX heel: caught ${bad.filter(r => rulePrediction(r) === 'heel').length}/${bad.length}, flat→heel ${ok.filter(r => rulePrediction(r) === 'heel').length}/${ok.length}, flat→good ${ok.filter(r => rulePrediction(r) === 'good').length}/${ok.length}`;
    }
    if (w === 'squat') ext += extLine(rulePrediction);
    console.log('規則'.padEnd(22), 'real kind', ratio(rt.kind, rt.n), JSON.stringify(Object.fromEntries(Object.entries(rt.perClass).map(([c, v]) => [c, Math.round(v.hit / v.n * 100) + '%']))) + ext);
}
