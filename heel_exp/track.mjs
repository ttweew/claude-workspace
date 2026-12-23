// 影像追腳跟、腳尖：站直時記下腳跟、腳尖兩小塊，當下在附近找最像的位置。node track.mjs <list.json> <影片資料夾> <輸出.json>
//   每一下只看腳跟 up > 14% 的格子（網站會說離地的）；另外抽沒報的幾格當對照
import { readFileSync, writeFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process';
const [, , L, V, OUT] = process.argv, reps = JSON.parse(readFileSync(L)).filter(r => r.frames.length && !r.clip.endsWith('front'));
const T = +(process.env.T || 48);          // 縮放：小腿長變成幾像素
const byClip = Map.groupBy(reps, r => r.clip), out = [];
// 灰階圖上取一塊（中心 cx, cy，單位是原圖像素；k：原圖一像素變幾格），雙線性
function patch(img, w, h, cx, cy, k, x0, x1, y0, y1) {
    const W = x1 - x0 + 1, H = y1 - y0 + 1, d = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = Math.min(w - 1.001, Math.max(0, cx + (x0 + i) / k)), y = Math.min(h - 1.001, Math.max(0, cy + (y0 + j) / k)), a = x | 0, b = y | 0, u = x - a, v = y - b;
        d[j * W + i] = (img[b * w + a] * (1 - u) + img[b * w + a + 1] * u) * (1 - v) + (img[(b + 1) * w + a] * (1 - u) + img[(b + 1) * w + a + 1] * u) * v;
    }
    return { W, H, d };
}
// 在大圖 big 裡找小圖 t 最像的位置（NCC）；回傳 { s（像不像）, dx, dy }，(0,0) 是沒動
function find(t, big, R) {
    let mt = 0; for (const v of t.d) mt += v; mt /= t.d.length; let st = 0; for (const v of t.d) st += (v - mt) ** 2;
    let best = { s: -2, dx: 0, dy: 0 }, at0 = 0;
    for (let oy = -R; oy <= R; oy++) for (let ox = -R; ox <= R; ox++) {
        let m = 0; for (let j = 0; j < t.H; j++) for (let i = 0; i < t.W; i++) m += big.d[(j + oy + R) * big.W + i + ox + R]; m /= t.d.length;
        let c = 0, sb = 0; for (let j = 0; j < t.H; j++) for (let i = 0; i < t.W; i++) { const q = big.d[(j + oy + R) * big.W + i + ox + R] - m; c += q * (t.d[j * t.W + i] - mt); sb += q * q; }
        const s = c / Math.sqrt(st * sb + 1e-6); if (!ox && !oy) at0 = s; if (s > best.s) best = { s, dx: ox, dy: oy };
    }
    return { ...best, at0, sd: Math.sqrt(st / t.d.length) };
}
const HX = [-0.2, 0.2], HY = [-0.12, 0.14], R = Math.round(0.45 * T);
for (const [clip, list] of byClip) {
    const { w, h } = list[0], r = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', `${V}/${clip}.mp4`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 30 }), vid = r.stdout, N = Math.floor(vid.length / (w * h));
    const frame = t => { const n = Math.min(N - 1, Math.max(0, Math.round(t / 1000 * 15))); return vid.subarray(n * w * h, (n + 1) * w * h); };
    for (const rep of list) {
        const f0 = rep.frames[0], k = T / f0.shank, box = [HX[0] * T, HX[1] * T, HY[0] * T, HY[1] * T].map(Math.round), base = frame(f0.bt);
        const th = patch(base, w, h, f0.bx, f0.by, k, ...box), tt = patch(base, w, h, f0.tx, f0.ty, k, ...box), rows = [];
        for (const f of rep.frames) {
            const img = frame(f.t), big = (x, y) => patch(img, w, h, x, y, k, box[0] - R, box[1] + R, box[2] - R, box[3] + R);
            const a = find(th, big(f0.bx, f0.by), R), b = find(tt, big(f0.tx, f0.ty), R);
            rows.push({ t: f.t, up: f.up, knee: f.knee, h: [+a.s.toFixed(3), a.dx / T, a.dy / T, +a.at0.toFixed(3), Math.round(a.sd)], o: [+b.s.toFixed(3), b.dx / T, b.dy / T, +b.at0.toFixed(3), Math.round(b.sd)] });
        }
        out.push({ clip, n: rep.n, errors: rep.errors, min: rep.min, rows });
    }
}
writeFileSync(OUT, JSON.stringify(out)); console.log('下', out.length, '格', out.reduce((a, r) => a + r.rows.length, 0));
