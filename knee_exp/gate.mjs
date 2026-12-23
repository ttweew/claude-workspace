// 每一下（正面數的）：不設「正對手機」的條件時有沒有報內夾，和幾種「有沒有正對」的量法。node gate.mjs <專案> <rec|ec3d> <來源…>
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [repo, kind, ...src] = process.argv.slice(2), imp = p => import(pathToFileURL(repo + '/' + p).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
const { FrontCounter, hipPoints } = await imp('js/analysis/front-count.js');
let log = [];
FrontCounter.prototype.facing = () => true;
const update = FrontCounter.prototype.update;
FrontCounter.prototype.update = function (lm, t) {
    const o = update.call(this, lm, t), r = this.track.at(-1);
    if (lm && r && r.t === t) log.push({ t, wide: r.wide, leg: r.leg, tall: this.leg, low: !!this.low, hips: Math.abs(lm[23].x - lm[24].x), torso: r.torso });
    return o;
};
const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; }, r3 = v => v === null ? null : +v.toFixed(3);
async function run(rec, tag) {
    log = [];
    const W = rec.meta.videoWidth, H = rec.meta.videoHeight, asp = W / H;
    const { reps } = await analyzeRecording(rec, W, H, { workout: 'squat' });
    for (const p of reps) {
        if (!p.front) continue;
        const s = p.start * 1000, e = p.end * 1000, inn = log.filter(r => r.t >= s && r.t <= e && r.low), up = log.filter(r => !r.low && r.t >= s - 3000 && r.t <= e + 100 && r.leg);
        const last = log.filter(r => !r.low && r.leg && r.t <= s + 100 && r.t >= s - 10000);
        console.log(JSON.stringify({ ...tag, n: p.n, knees: !!p.knees, cave: p.errors.includes('cave'), peak: p.peaks && p.peaks.cave || null,
            up: r3(med(up.map(r => r.wide / r.leg * asp))), last: r3(med(last.map(r => r.wide / r.leg * asp))), low: r3(med(inn.map(r => r.wide / r.tall * asp))),
            hipLow: r3(med(inn.map(r => r.hips / r.tall * asp))), hipUp: r3(med(up.map(r => r.hips / r.leg * asp))), view: r3(med(up.map(r => (r.wide + r.hips) / (2 * r.torso) * asp))) }));
    }
}
if (kind === 'rec') for (const f of src) { let p; try { p = parseRecording(readFileSync(f, 'utf8')); } catch { continue; } await run(p, { f: f.split('/').pop().replace('.json', '') }); }
if (kind === 'ec3d') {
    const { restore, TO_MP } = await imp('tools/ec3d-convert.mjs'), d = JSON.parse(readFileSync(src[0], 'utf8')), M = 1.7 / 0.56 * 0.95;
    for (const yaw of [0, 15, 30, 45]) for (const [cam, dist] of [[1, 2.5]]) for (const s of d.sequences) {
        if (s.exercise !== 'SQUAT') continue;
        const a = yaw * Math.PI / 180, W = 720, H = 1280, F = 1100;
        const shot = restore(s.frames, s.exercise).map(f => TO_MP.map(j => { const [x, y, z] = f[j].map(v => v * M), xr = x * Math.cos(a) - y * Math.sin(a), depth = dist - (x * Math.sin(a) + y * Math.cos(a)); return { x: 0.5 + F * xr / depth / W, y: 0.5 - F * (z - cam) / depth / H, z: 0, visibility: 0.99 }; }));
        const all = [...Array(45).fill(shot[0]), ...shot, ...Array(45).fill(shot.at(-1))];
        await run({ meta: { workout: 'squat', videoWidth: W, videoHeight: H }, frames: all.map((raw, i) => ({ t: Math.round(i * 1000 / 30), raw, world: null })) }, { f: 'ec3d', who: s.subject, label: s.label, yaw });
    }
}
