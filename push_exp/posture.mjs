// 真的伏地挺身和休息時多數的那幾下，姿勢上差在哪：每一下開始（最高點）附近，屁股、膝蓋、腳踝比手腕高多少 ÷ 肩膀比手腕高多少
import { readFileSync } from 'node:fs';
import { load, pt, mainView } from './lib.mjs';
import { run } from './online.mjs';
const S = process.argv[2], SIDE = process.argv[3], E = S + '/push_exp/', o = { hands: 1 };
const sets = load(E + 'cache.json'), rest = [...load(E + 'rest_0.json'), ...load(E + 'rest_1.json')].filter(d => d.side === SIDE);
const clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
const med = v => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
function feat(d, r) { // 這一下整段的中位數
    const idx = d.t.map((t, i) => [t, i]).filter(([t]) => t >= r.start && t <= r.end).map(x => x[1]);
    const rows = idx.map(i => d.pts[i]).filter(Boolean), out = {};
    const mid = (row, a, b) => { const p = pt(row, a), q = pt(row, b); return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, v: Math.max(p.v, q.v) }; };
    const wr = row => { const w = [pt(row, 15), pt(row, 16)].filter(q => q.v >= .65); return w.length ? w.reduce((t, q) => t + q.y, 0) / w.length : NaN; };
    for (const [k, a, b] of [['hip', 23, 24], ['knee', 25, 26], ['ankle', 27, 28]]) { out[k] = med(rows.map(r2 => (wr(r2) - mid(r2, a, b).y) / r.h0)); out[k + 'V'] = med(rows.map(r2 => mid(r2, a, b).v)); }
    const sh = rows.map(r2 => mid(r2, 11, 12)), wx = rows.map(r2 => { const w = [pt(r2, 15), pt(r2, 16)].filter(q => q.v >= .65); return w.length ? w.reduce((t, q) => t + q.x, 0) / w.length : NaN; });
    out.dx = med(rows.map((r2, i) => Math.abs(wx[i] - sh[i].x) * d.W / d.H / r.h0)); // 手腕和肩膀左右差多少
    out.hands = r.hands; out.drop = r.drop; out.ms = r.end - r.start; return out;
}
const f = x => (Number.isFinite(x) ? x.toFixed(2) : 'x').padStart(6), show = x => ['hip', 'hipV', 'knee', 'kneeV', 'ankle', 'ankleV', 'dx', 'hands', 'drop'].map(k => f(x[k])).join('') + String(x.ms).padStart(7);
console.log('欄位 hip hipV knee kneeV ankle ankleV dx hands drop ms');
const real = {}; for (const s of sets) { const d = s.sides[SIDE]; if (!d) continue; const v = mainView(d.view); for (const r of run(d, o)) (real[v] ??= []).push(feat(d, r)); }
const q = (v, p) => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; };
for (const [v, list] of Object.entries(real)) for (const p of [0, .01, .05, .5, .95, .99, 1]) console.log(v.padEnd(8), 'p' + String(p).padEnd(5), ['hip', 'hipV', 'knee', 'kneeV', 'ankle', 'ankleV', 'dx', 'hands', 'drop', 'ms'].map(k => f(q(list.map(x => x[k]), p))).join(' '), list.length);
console.log('休息時多數的：');
for (const d of rest) { const c = clips.get(d.name), t0 = d.t[0] / 1000, a = c.rest[0] - c.a + (c.kind === 'lead' || c.kind === 'before' ? 0 : 1), b = c.rest[1] - c.a + (['lead', 'rest', 'before'].includes(c.kind) ? .5 : 0);
    for (const r of run(d, o)) if (r.end / 1000 - t0 > a && r.end / 1000 - t0 <= b) console.log(show(feat(d, r)), d.name, (r.start / 1000 - t0).toFixed(1) + '~' + (r.end / 1000 - t0).toFixed(1)); }
