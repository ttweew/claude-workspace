// 第二版：站直時的腳以前腳掌為軸轉 A 度，和現在的畫面比「邊的方向」（梯度），量整隻腳轉了幾度
export const G = { T: +(process.env.T || 48), back: +(process.env.BK || 0.14), above: +(process.env.AB || 0.05), below: +(process.env.BE || 0.16), ball: +(process.env.BALL || 0.75), fore: +(process.env.FO || 0.1), R: +(process.env.R || 0.2), blur: +(process.env.BL || 1), angles: (process.env.ANG || '0,4,8,12,16,20,25,30,36').split(',').map(Number) };
const sampler = (img, w, h) => (x, y) => { if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return NaN; const a = Math.min(w - 2, x | 0), b = Math.min(h - 2, y | 0), p = x - a, q = y - b, o = b * w + a; return (img[o] * (1 - p) + img[o + 1] * p) * (1 - q) + (img[o + w] * (1 - p) + img[o + w + 1] * p) * q; };
function blurred(d, W, H, n) { for (let z = 0; z < n; z++) { const o = new Float32Array(d.length); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, c = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const v = d[y * W + x]; if (Number.isNaN(v)) continue; const k = (a ? 1 : 2) * (b ? 1 : 2); s += v * k; c += k; } o[j * W + i] = c ? s / c : NaN; } d = o; } return d; }
function grads(d, W, H) { const gx = new Float32Array(W * H), gy = new Float32Array(W * H); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const o = j * W + i, x = d[o + 1] - d[o - 1], y = d[o + W] - d[o - W]; gx[o] = Number.isNaN(x) ? 0 : x; gy[o] = Number.isNaN(y) ? 0 : y; } return { gx, gy }; }
export function bank(img, w, h, H, P, shank) {
    const g = sampler(img, w, h), k = G.T / shank, dir = Math.sign(P.x - H.x) || 1, len = Math.abs(P.x - H.x) * G.ball * k, B = { x: H.x + (P.x - H.x) * G.ball, y: H.y };
    const x0 = Math.round(-len - G.back * G.T), x1 = Math.round(G.fore * G.T), top = Math.round(-G.above * G.T), y1 = Math.round(G.below * G.T);
    const list = G.angles.map(A => { const c = Math.cos(A * Math.PI / 180), s = Math.sin(A * Math.PI / 180), Y0 = top - Math.ceil(s * (len + G.back * G.T)) - 2, X0 = x0 - 2, W = x1 + 2 - X0 + 1, HH = y1 + 2 - Y0 + 1, d = new Float32Array(W * HH), m = new Uint8Array(W * HH);
        for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) { const u = X0 + i, v = Y0 + j, a = u * c + v * s, b = -u * s + v * c; d[j * W + i] = g(B.x + dir * a / k, B.y + b / k); m[j * W + i] = b >= top && b <= y1 && a >= x0 && a <= x1 ? 1 : 0; }
        const e = blurred(d, W, HH, G.blur), { gx, gy } = grads(e, W, HH), idx = []; let p = 0; for (let q = 0; q < m.length; q++) if (m[q]) { idx.push(q); p += gx[q] ** 2 + gy[q] ** 2; }
        return { A, W, H: HH, X0, Y0, idx, tx: Float32Array.from(idx, q => gx[q]), ty: Float32Array.from(idx, q => gy[q]), p }; });
    return { k, dir, B, x0, x1, y1, len, list, edge: Math.sqrt(list[0].p / list[0].idx.length) };
}
export function angle(b, img, w, h) {
    const g = sampler(img, w, h), r = Math.round(G.R * G.T), Y = Math.min(...b.list.map(t => t.Y0)) - r - 2, X = b.x0 - 2 - r - 2, W = b.x1 + 2 + r + 2 - X + 1, HH = b.y1 + 2 + r + 2 - Y + 1; let d = new Float32Array(W * HH);
    for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) d[j * W + i] = g(b.B.x + b.dir * (X + i) / b.k, b.B.y + (Y + j) / b.k);
    d = blurred(d, W, HH, G.blur); const { gx, gy } = grads(d, W, HH), e2 = new Float32Array(W * HH); for (let q = 0; q < e2.length; q++) e2[q] = gx[q] ** 2 + gy[q] ** 2;
    const res = b.list.map(t => { let best = -2, bx = 0, by = 0; const n = t.idx.length, off = Int32Array.from(t.idx, q => ((q / t.W | 0) + t.Y0 - Y) * W + (q % t.W) + t.X0 - X);
        for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) { const sh = oy * W + ox; let c = 0, p = 0; for (let e = 0; e < n; e++) { const o = off[e] + sh; c += gx[o] * t.tx[e] + gy[o] * t.ty[e]; p += e2[o]; } const s = c / Math.sqrt(p * t.p + 1e-6); if (s > best) { best = s; bx = ox; by = oy; } }
        return { A: t.A, s: best, dx: bx, dy: by }; });
    const i = res.reduce((m, x, j) => (x.s > res[m].s ? j : m), 0); let A = res[i].A; if (i > 0 && i < res.length - 1) { const [p, q, s] = [res[i - 1].s, res[i].s, res[i + 1].s], den = p - 2 * q + s; if (den < 0) A += Math.max(-1, Math.min(1, 0.5 * (p - s) / den)) * (res[i + 1].A - res[i - 1].A) / 2; }
    return { A, s: res[i].s, s0: res[0].s, all: res, up: Math.sin(A * Math.PI / 180) * b.len / G.T, edge: b.edge, dx: res[i].dx / G.T, dy: res[i].dy / G.T };
}
