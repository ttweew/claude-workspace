// 個人校正有沒有用：Mendeley 側面做對的深蹲，前面先站好 2 秒（網站叫人這樣做），手機歪 0、±4、±8、±12 度；有、沒有校正
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, DIR, WANT = 'good'] = process.argv, load = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await load('js/data/replay-core.js'), { WorkoutTracker } = await load('js/analysis/tracker.js'), { PosePipeline } = await load('js/skeleton/pipeline.js'), { parseName, misfiled } = await load('tools/mendeley.mjs');
const turn = (raw, w, h, deg) => { const c = .85 * Math.cos(deg * Math.PI / 180), s = .85 * Math.sin(deg * Math.PI / 180); return raw && raw.map(p => { const x = (p.x - .5) * w, y = (p.y - .5) * h; return { ...p, x: (x * c - y * s) / w + .5, y: (x * s + y * c) / h + .5 }; }); };
const files = (await readdir(DIR)).filter(n => { const i = parseName(n); return i && i.side === 'A' && i.camera === 'side' && i.exercise === 'squat' && i.quality === WANT && !misfiled(i); }), recs = [];
for (const f of files) recs.push(parseRecording(await readFile(join(DIR, f), 'utf8')));
const tall = (f, h, w) => { if (!f.raw) return -1; const hip = (f.raw[23].y + f.raw[24].y) / 2, ank = (f.raw[27].y + f.raw[28].y) / 2, sh = (f.raw[11].y + f.raw[12].y) / 2; return ank - sh; };
function run(rec, deg, stand, calibrate) {
    const { videoWidth: w, videoHeight: h } = rec.meta, pipe = new PosePipeline(), tr = new WorkoutTracker('squat'); if (!calibrate) tr.calibrator = null;
    const t0 = rec.frames[0].t, early = rec.frames.filter(f => f.t - t0 < 6000), best = early.reduce((a, b) => (tall(b, h, w) > tall(a, h, w) ? b : a));
    const list = stand ? [...Array.from({ length: 60 }, (_, i) => ({ t: i * 1000 / 30, raw: best.raw })), ...rec.frames.map(f => ({ t: f.t - t0 + 2000, raw: f.raw }))] : rec.frames.map(f => ({ t: f.t - t0, raw: f.raw }));
    let base = null; for (const f of list) { const r = tr.update(pipe.process(turn(f.raw, w, h, deg), f.t, w, h), f.t); if (r.calibrated) base = r.calibrated; }
    const items = tr.items.filter(i => !i.front); return { n: items.length, bad: items.filter(i => i.errors.length).length, lean: items.filter(i => i.errors.includes('lean')).length, base };
}
for (const stand of [false, true]) for (const deg of [0, 4, -4, 8, -8, 12, -12]) { const out = [true, false].map(c => { const r = recs.map(x => run(x, deg, stand, c)); return { cal: r.filter(x => x.base).length, n: r.reduce((a, x) => a + x.n, 0), bad: r.reduce((a, x) => a + x.bad, 0), lean: r.reduce((a, x) => a + x.lean, 0), tilt: r.filter(x => x.base).map(x => x.base.tilt).sort((a, b) => a - b) }; });
    console.log((stand ? '先站好 2 秒' : '沒有先站好').padEnd(8), ('歪 ' + deg + '°').padEnd(8), '校正到', out[0].cal + '／' + recs.length, '｜有校正：', out[0].n, '下，被說', out[0].bad, '（前傾', out[0].lean + '）｜沒有校正：', out[1].n, '下，被說', out[1].bad, '（前傾', out[1].lean + '）｜校正到的角度中位數', out[0].tilt[out[0].tilt.length >> 1]); }
