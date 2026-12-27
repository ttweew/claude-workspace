// 把別人的門檻調到最好（用考題的答案調，最有利）：兩個門檻 × 三種看哪一邊
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const W = process.argv[2], D = process.argv[3], load = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await load('js/data/replay-core.js'), { parseLabels } = await load('tools/mmfit.mjs'), { labelOf, countSummary } = await load('tools/rehab24.mjs');
const JOINTS = { squat: { L: [23, 25, 27], R: [24, 26, 28] }, pushup: { L: [11, 13, 15], R: [12, 14, 16] } };
const angle = (p, [a, b, c], w, h) => { const ux = (p[a].x - p[b].x) * w, uy = (p[a].y - p[b].y) * h, vx = (p[c].x - p[b].x) * w, vy = (p[c].y - p[b].y) * h, n = Math.hypot(ux, uy) * Math.hypot(vx, vy); return n ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / n))) * 180 / Math.PI : NaN; };
const series = (rec, workout) => { const t0 = rec.frames[0].t, { videoWidth: w, videoHeight: h } = rec.meta; return rec.frames.filter(f => f.raw).map(f => { const L = angle(f.raw, JOINTS[workout].L, w, h), R = angle(f.raw, JOINTS[workout].R, w, h); return { t: (f.t - t0) / 1000, L, R, M: (L + R) / 2 }; }); };
const count = (s, side, lo, hi) => { let low = null; const reps = []; for (const f of s) { const a = f[side]; if (a < lo) { if (!low || a < low.a) low = { a, bottom: f.t }; } else if (a > hi && low) { reps.push({ bottom: low.bottom }); low = null; } } return reps; };
const labels = new Map(), sets = [];
for (const n of await readdir(D + '/mmfit/labels')) { const who = (/^(w\d{2})_labels\.csv$/.exec(n) || [])[1]; for (const r of (who && parseLabels(await readFile(join(D, 'mmfit/labels', n), 'utf8')).rows) || []) labels.set(who + '|' + r.exercise + '|' + r.start, r.reps); }
for (const [ex, wo, dir] of [['squats', 'squat', 'rec2'], ['pushups', 'pushup', 'rec']]) for (const n of await readdir(join(D, 'mmfit', dir))) {
    const m = /^(w\d{2})_(squats|pushups)_(\d{1,7})_A\.json$/.exec(n); if (!m || m[2] !== ex || !labels.has(m[1] + '|' + ex + '|' + Number(m[3]))) continue;
    sets.push({ kind: ex, label: labels.get(m[1] + '|' + ex + '|' + Number(m[3])), s: series(parseRecording(await readFile(join(D, 'mmfit', dir, n), 'utf8')), wo) });
}
for (const set of JSON.parse(await readFile(D + '/rehab24/sets.json', 'utf8'))) { const f = join(D, 'rehab24/rec', set.name + '.json'); if (set.exercise === 6 && existsSync(f)) sets.push({ kind: set.view, set, s: series(parseRecording(await readFile(f, 'utf8')), 'squat') }); }
const kinds = ['squats', 'pushups', 'side', 'half', 'front'], out = [];
for (const side of ['L', 'R', 'M']) for (let lo = 80; lo <= 150; lo += 5) for (let hi = Math.max(lo + 5, 110); hi <= 175; hi += 5) {
    const got = {};
    for (const k of kinds) { const mine = sets.filter(x => x.kind === k);
        if (k === 'squats' || k === 'pushups') got[k] = [mine.filter(x => count(x.s, side, lo, hi).length === x.label).length, mine.length];
        else { const c = countSummary(mine.map(x => { const counts = x.set.reps.map(() => 0), extra = []; for (const r of count(x.s, side, lo, hi)) { const at = labelOf(r, x.set); if (at < 0) extra.push(r); else counts[at]++; } return { counts, extra }; })); got[k] = [c.exact, c.reps]; } }
    out.push({ side, lo, hi, got, mean: kinds.reduce((a, k) => a + got[k][0] / got[k][1], 0) / kinds.length });
}
const show = o => o.side + ' ' + o.lo + '/' + o.hi + '  ' + kinds.map(k => k + ' ' + o.got[k].join('/')).join('  ') + '  平均 ' + (o.mean * 100).toFixed(1);
console.log('一組門檻用在全部，最好的 5 個'); out.sort((a, b) => b.mean - a.mean).slice(0, 5).forEach(o => console.log(show(o)));
console.log('伏地挺身自己最好的、深蹲自己最好的');
const push = [...out].sort((a, b) => b.got.pushups[0] - a.got.pushups[0]); push.slice(0, 5).forEach(o => console.log(show(o)));
const sq = o => ['squats', 'side', 'half', 'front'].reduce((a, k) => a + o.got[k][0] / o.got[k][1], 0) / 4; [...out].sort((a, b) => sq(b) - sq(a)).slice(0, 5).forEach(o => console.log(show(o) + '  深蹲四項平均 ' + (sq(o) * 100).toFixed(1)));
console.log('常見的 90/160'); out.filter(o => o.lo === 90 && o.hi === 160).forEach(o => console.log(show(o))); console.log('論文的 130/150'); out.filter(o => o.lo === 130 && o.hi === 150).forEach(o => console.log(show(o)));
