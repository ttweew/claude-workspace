// 量整隻腳轉了幾度：站直時的腳（腳跟到前腳掌）以前腳掌為軸轉 A 度當樣板，在現在的畫面找最像的角度和位置
import { sightOf } from './sight.mjs'; import { med } from './match.mjs';
export const CFG = { T: +(process.env.T || 32), back: 0.16, above: +(process.env.AB || 0.08), below: +(process.env.BE || 0.14), ball: 0.75, fore: 0.05, R: 0.22, angles: [0, 5, 10, 15, 20, 25, 30, 36] };
// base：灰階圖取樣函式 at(x, y)；H、P 腳跟、腳尖（像素）；shank（像素）
const at = (img, w, h) => (x, y) => { if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return -1; const a = Math.min(w - 2, x | 0), b = Math.min(h - 2, y | 0), p = x - a, q = y - b, o = b * w + a; return (img[o] * (1 - p) + img[o + 1] * p) * (1 - q) + (img[o + w] * (1 - p) + img[o + w + 1] * p) * q; };
export function bank(img, w, h, H, P, shank) {
    const g = at(img, w, h), k = CFG.T / shank, dir = Math.sign(P.x - H.x) || 1, B = { x: H.x + (P.x - H.x) * CFG.ball, y: H.y + (P.y - H.y) * 0 }, len = Math.abs(B.x - H.x) * k;   // 軸：前腳掌，高度用腳跟的點
    const x0 = Math.round(-len - CFG.back * CFG.T), x1 = Math.round(CFG.fore * CFG.T), top = Math.round(-(CFG.above + 0.0) * CFG.T), y1 = Math.round(CFG.below * CFG.T), list = [];
    const maxUp = Math.round(Math.sin(36 * Math.PI / 180) * len); // 樣板的上緣要裝得下抬起來的腳跟
    for (const A of CFG.angles) { const c = Math.cos(A * Math.PI / 180), s = Math.sin(A * Math.PI / 180), W = x1 - x0 + 1, Y0 = top - Math.round(Math.sin(A * Math.PI / 180) * len), HH = y1 - Y0 + 1, d = new Float32Array(W * HH), m = new Uint8Array(W * HH); let n = 0;
        for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) { const u = x0 + i, v = Y0 + j;   // 現在畫面上（以軸為中心、腳尖朝右）的位置 → 站直時的位置：轉回去
            const a = u * c + v * s, b = -u * s + v * c;   // 腳跟抬高（u<0 的那端往上）＝ 轉回去時往下
            if (b < top || b > y1 || a < x0 || a > x1) continue; const val = g(B.x + dir * a / k, B.y + b / k); if (val < 0) continue; d[j * W + i] = val; m[j * W + i] = 1; n++; }
        list.push({ A, W, H: HH, Y0, d, m, n }); }
    return { k, dir, B, x0, x1, top, y1, list, len };
}
export function angle(b, img, w, h) {
    const g = at(img, w, h), r = Math.round(CFG.R * CFG.T), Ymin = Math.min(...b.list.map(t => t.Y0)) - r, W = b.x1 - b.x0 + 1 + 2 * r, HH = b.y1 + r - Ymin + 1, big = new Float32Array(W * HH);
    for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) big[j * W + i] = g(b.B.x + b.dir * (b.x0 - r + i) / b.k, b.B.y + (Ymin + j) / b.k);
    const res = b.list.map(t => { let best = -2, bx = 0, by = 0; const idx = []; for (let q = 0; q < t.m.length; q++) if (t.m[q]) idx.push(q); const n = idx.length; let mt = 0; for (const q of idx) mt += t.d[q]; mt /= n; let st = 0; const z = idx.map(q => { const v = t.d[q] - mt; st += v * v; return v; });
        for (let oy = 0; oy <= 2 * r; oy++) for (let ox = 0; ox <= 2 * r; ox++) { let sm = 0, sq = 0, cr = 0; for (let e = 0; e < n; e++) { const q = idx[e], v = big[((q / t.W | 0) + t.Y0 - r + oy - Ymin) * W + (q % t.W) + ox]; sm += v; sq += v * v; cr += v * z[e]; } const s = cr / Math.sqrt(Math.max(1e-6, st * (sq - sm * sm / n))); if (s > best) { best = s; bx = ox - r; by = oy - r; } }
        return { A: t.A, s: best, dx: bx, dy: by, sd: Math.sqrt(st / n) }; });
    const i = res.reduce((m, x, j) => (x.s > res[m].s ? j : m), 0); let A = res[i].A; if (i > 0 && i < res.length - 1) { const [p, q, s] = [res[i - 1].s, res[i].s, res[i + 1].s], den = p - 2 * q + s; if (den < 0) A += 0.5 * (p - s) / den * (res[i + 1].A - res[i - 1].A) / 2; }
    return { A, s: res[i].s, s0: res[0].s, all: res, up: Math.sin(A * Math.PI / 180) * b.len / CFG.T };
}
