// 共用：灰階圖取一塊、找最像的位置（NCC，正規化相關：不受亮度、對比影響）
export function patch(img, w, h, cx, cy, k, [x0, x1, y0, y1]) {
    const W = x1 - x0 + 1, H = y1 - y0 + 1, d = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = Math.min(w - 1.001, Math.max(0, cx + (x0 + i) / k)), y = Math.min(h - 1.001, Math.max(0, cy + (y0 + j) / k)), a = x | 0, b = y | 0, u = x - a, v = y - b, o = b * w + a;
        d[j * W + i] = (img[o] * (1 - u) + img[o + 1] * u) * (1 - v) + (img[o + w] * (1 - u) + img[o + w + 1] * u) * v;
    }
    return { W, H, d };
}
export function find(t, big, R) {
    const n = t.d.length; let mt = 0; for (const v of t.d) mt += v; mt /= n; let st = 0; const z = new Float32Array(n); for (let i = 0; i < n; i++) { z[i] = t.d[i] - mt; st += z[i] * z[i]; }
    let best = { s: -2, dx: 0, dy: 0 }, at0 = 0;
    for (let oy = -R; oy <= R; oy++) for (let ox = -R; ox <= R; ox++) {
        let m = 0, q2 = 0, c = 0;
        for (let j = 0; j < t.H; j++) { const o = (j + oy + R) * big.W + ox + R; for (let i = 0; i < t.W; i++) { const q = big.d[o + i]; m += q; q2 += q * q; c += q * z[j * t.W + i]; } }
        const s = c / Math.sqrt(st * Math.max(1e-6, q2 - m * m / n) + 1e-6);
        if (!ox && !oy) at0 = s; if (s > best.s) best = { s, dx: ox, dy: oy };
    }
    return { ...best, at0, sd: Math.sqrt(st / n) };
}
export const med = l => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
