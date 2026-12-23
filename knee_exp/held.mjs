// 每一下「持續 0.4 秒的最低 K/A」：照網站即時的判斷方式。node held.mjs <專案> <種類> <輸出> <來源…>
//   種類：rec（錄製檔）、ec3d（JSON；投影成手機正面）、zenodo（CSV 資料夾）
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [repo, kind, outFile, ...src] = process.argv.slice(2), imp = p => import(pathToFileURL(repo + '/' + p).href);
const { parseRecording } = await imp('js/data/replay-core.js');
const { FrontCounter, HIP_RULES } = await imp('js/analysis/front-count.js');
const { viewRatio } = await imp('js/analysis/view.js');
const { heldMax } = await imp('js/analysis/features.js');
const V = 0.5, ok = q => !!q && q.visibility >= V && Number.isFinite(q.x);
const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
export function reps(frames, w, h) {
    const c = new FrontCounter(HIP_RULES.squat), out = [], rows = [];
    let lowNow = false;
    for (const f of frames) {
        const p = f.raw || null, r = c.update(p, f.t), low = !!c.low || !!r.rep;
        const row = { t: f.t, low, high: !!r.ratio && r.ratio > 0.93, ka: null, aw: null, k: null, view: p ? viewRatio(p, w, h) : null };
        if (p && [11, 12, 25, 26, 27, 28].every(i => ok(p[i]))) {
            const dir = Math.sign(p[11].x - p[12].x) || 1, A = dir * (p[27].x - p[28].x), K = dir * (p[25].x - p[26].x), W = dir * (p[11].x - p[12].x);
            if (A > 0.2 * W && W > 0) { row.ka = K / A; row.aw = A / W; row.k = K; }
        }
        rows.push(row);
        if (r.rep) {
            const inside = rows.filter(x => x.t >= r.rep.start && x.t <= r.rep.end), lows = inside.filter(x => x.low);
            const view = med(rows.filter(x => x.t >= r.rep.start - 1000 && x.t <= r.rep.end).map(x => x.view));
            const held = heldMax(lows.map(x => ({ t: x.t, v: x.ka === null ? null : -x.ka })));
            const stand = rows.filter(x => x.high && x.k !== null && x.t <= r.rep.start + 300 && x.t >= r.rep.start - 1000), ks = stand.length >= 5 ? med(stand.map(x => x.k)) : null, as = ks ? med(stand.map(x => x.k / x.ka)) : null;
            const h1 = ks > 0 ? heldMax(lows.map(x => ({ t: x.t, v: x.k === null ? null : -x.k / ks }))) : null, h2 = ks > 0 ? heldMax(lows.map(x => ({ t: x.t, v: x.ka === null ? null : -x.ka / (ks / as) }))) : null;
            const hb = ks > 0 ? heldMax(lows.map(x => ({ t: x.t, v: x.ka === null ? null : -Math.max(x.ka / 0.9, x.k / ks / 1.45) }))) : null;
            const wide = heldMax(inside.map(x => ({ t: x.t, v: x.aw })));
            out.push({ t: Math.round(r.rep.bottom), n: lows.length, seen: +(lows.filter(x => x.ka !== null).length / Math.max(1, lows.length)).toFixed(2), view: view && +view.toFixed(2), held: held === null || held === undefined ? null : +(-held).toFixed(3), aw: med(inside.map(x => x.aw)), r1: Number.isFinite(h1) && h1 !== null ? +(-h1).toFixed(3) : null, r2: Number.isFinite(h2) && h2 !== null ? +(-h2).toFixed(3) : null, both: Number.isFinite(hb) && hb !== null ? +(-hb).toFixed(3) : null, base: stand.length });
        }
    }
    return out;
}
const lines = [];
if (kind === 'rec') for (const file of src) {
    let p; try { p = parseRecording(readFileSync(file, 'utf8')); } catch (e) { continue; }
    for (const r of reps(p.frames, p.meta.videoWidth, p.meta.videoHeight)) lines.push({ f: file.split('/').pop(), ...r });
}
if (kind === 'ec3d') {
    const { restore, TO_MP } = await imp('tools/ec3d-convert.mjs'), { hipPoints } = await imp('js/analysis/front-count.js');
    const d = JSON.parse(readFileSync(src[0], 'utf8')), M = 1.7 / 0.56 * 0.95;    // 單位換成公尺（站直頭到腳約 0.56 → 約 1.6 公尺）
    for (const yaw of [0, 15, 30]) for (const [cam, dist] of [[0.2, 2.5], [1, 2.5], [1, 3.5]]) for (const s of d.sequences) {
        if (s.exercise !== 'SQUAT') continue;
        const world = restore(s.frames, s.exercise), a = yaw * Math.PI / 180, W = 720, H = 1280, F = 1100;
        const shot = world.map(f => TO_MP.map(j => {
            const [x, y, z] = f[j].map(v => v * M), xr = x * Math.cos(a) - y * Math.sin(a), yr = x * Math.sin(a) + y * Math.cos(a), depth = dist - yr;
            return { x: 0.5 + F * xr / depth / W, y: 0.5 - F * (z - cam) / depth / H + (cam - 0.8) * -0.0, z: 0, visibility: 0.99 };
        }));
        const pad = 45, all = [...Array(pad).fill(shot[0]), ...shot, ...Array(pad).fill(shot.at(-1))];
        const rs = reps(all.map((raw, i) => ({ t: Math.round(i * 1000 / 30), raw })), W, H);
        lines.push({ f: s.subject, label: s.label, rep: s.rep, yaw, cam, dist, found: rs.length, ...(rs[0] || {}) });
    }
}
if (kind === 'zenodo') {
    const { parseCsv, toRecording } = await imp('tools/zenodo-squat.mjs');
    for (const dir of src) for (const name of readdirSync(dir)) {
        const c = parseCsv(readFileSync(dir + '/' + name, 'utf8')), rec = toRecording(c.frames || c);
        for (const r of reps(rec.frames, rec.meta.videoWidth, rec.meta.videoHeight)) lines.push({ f: name, ...r });
    }
}
writeFileSync(outFile, lines.map(x => JSON.stringify(x)).join('\n') + '\n'); console.log(outFile.split('/').pop(), lines.length);
