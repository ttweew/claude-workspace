// 離線用的 sight：從一張灰階圖取一小塊（雙線性）；和網站的 js/platform/sight.js 同一個意思
export const sightOf = (img, w, h) => (x, y, k, [x0, x1, y0, y1]) => {
    const W = x1 - x0 + 1, H = y1 - y0 + 1, d = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const u = x + (x0 + i) / k, v = y + (y0 + j) / k; if (u < 0 || v < 0 || u > w - 1 || v > h - 1) continue;
        const a = Math.min(w - 2, u | 0), b = Math.min(h - 2, v | 0), p = u - a, q = v - b, o = b * w + a;
        d[j * W + i] = (img[o] * (1 - p) + img[o + 1] * p) * (1 - q) + (img[o + w] * (1 - p) + img[o + w + 1] * p) * q;
    }
    return { w: W, h: H, d };
};
