import { readFileSync } from 'node:fs';
export const PTS = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
export const load = f => JSON.parse(readFileSync(f, 'utf8'));
const IX = new Map(PTS.map((p, i) => [p, i]));
export const pt = (row, p) => { if (!row) return null; const i = IX.get(p) * 3; return { x: row[i], y: row[i + 1], v: row[i + 2] }; };
export const inside = q => q && q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1;
export const PICK = new Set(['w00', 'w01', 'w02', 'w03', 'w04', 'w05', 'w06', 'w07', 'w08']);
export const pctl = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
export function mainView(v) { const c = {}; for (const x of v) if (x) c[x] = (c[x] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; }
// 整組算完才數（和 hipCount 一樣）：h 每一格的高度或 null
export function count(h, { down, up, smooth = 5, min = 30, top = 0.95 }) {
    const half = smooth >> 1;
    const s = h.map((v, i) => { if (v === null) return null; const w = h.slice(Math.max(0, i - half), i + half + 1).filter(x => x !== null); return w.reduce((a, b) => a + b, 0) / w.length; });
    const sorted = s.filter(x => x !== null).sort((a, b) => a - b);
    if (sorted.length < min) return null;
    const h0 = pctl(sorted, top); if (!(h0 > 0)) return null;
    let n = 0, low = false;
    for (const v of s) { if (v === null) continue; if (!low && v / h0 < down) low = true; else if (low && v / h0 > up) { low = false; n++; } }
    return n;
}
