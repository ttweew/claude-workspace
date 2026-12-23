// 幾種範圍一起比：node variants.mjs <list.json> <影片資料夾> <輸出.json> <第幾份> <幾份>
import { readFileSync, writeFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { patch, find } from './match.mjs';
const [, , L, V, OUT, part, parts] = process.argv, reps = JSON.parse(readFileSync(L)).filter(r => r.frames.length && !r.clip.endsWith('front')), T = +(process.env.T || 48), R = Math.round(0.35 * T);
export const VAR = { A: [-0.2, 0.2, -0.12, 0.14], B: [-0.15, 0.35, -0.12, 0.14], C: [-0.3, 0.3, -0.2, 0.2], D: [-0.2, 0.35, -0.06, 0.16], E: [-0.25, 0.5, -0.12, 0.16] };
const out = [], clips = [...Map.groupBy(reps, r => r.clip)].filter((_, i) => i % +parts === +part);
for (const [clip, list] of clips) {
    if (!list.some(r => r.frames.some(f => f.up > 0.07))) continue;
    const { w, h } = list[0], vid = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', `${V}/${clip}.mp4`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 30 }).stdout, N = Math.floor(vid.length / (w * h));
    const frame = t => { const n = Math.min(N - 1, Math.max(0, Math.round(t / 1000 * 15))); return vid.subarray(n * w * h, (n + 1) * w * h); };
    for (const rep of list) {
        const f0 = rep.frames[0], k = T / f0.shank, base = frame(f0.bt), dir = Math.sign(f0.tx - f0.bx) || 1, box = {}, tpl = {};
        for (const [n, [a, b, c, d]] of Object.entries(VAR)) { box[n] = [dir > 0 ? a : -b, dir > 0 ? b : -a, c, d].map(v => Math.round(v * T)); tpl[n] = patch(base, w, h, f0.bx, f0.by, k, box[n]); }
        const rows = rep.frames.filter(f => f.up > 0.07).map(f => { const img = frame(f.t), o = { t: f.t, up: f.up, knee: f.knee };
            for (const n in VAR) { const b = box[n], g = find(tpl[n], patch(img, w, h, f0.bx, f0.by, k, [b[0] - R, b[1] + R, b[2] - R, b[3] + R]), R); o[n] = [+g.s.toFixed(3), +(g.dx / T).toFixed(3), +(-g.dy / T).toFixed(3), +g.at0.toFixed(3), Math.round(g.sd)]; } return o; });
        if (rows.length) out.push({ clip, n: rep.n, errors: rep.errors, min: rep.min, rows });
    }
}
writeFileSync(OUT, JSON.stringify(out)); console.log(part, clips.length, out.length);
