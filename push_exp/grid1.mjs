// w00～w08：量法 × 門檻，每一種數對幾組（整組算完才數）
import { load, pt, PICK, mainView, count, pctl } from './lib.mjs';
const sets = load(process.argv[2]).filter(s => PICK.has(s.w));
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const SIG = {
    // 看得到（.65）的手腕平均
    seenMean: d => d.pts.map(r => { if (!r) return null; const a = pt(r, 11), b = pt(r, 12); if (a.v < .65 || b.v < .65) return null; const w = [pt(r, 15), pt(r, 16)].filter(q => q.v >= .65); return w.length ? w.reduce((t, q) => t + q.y, 0) / w.length - (a.y + b.y) / 2 : null; }),
    // 可信度 .3 以上的手腕裡比較低的那隻（撐在地上的）
    lowWrist: d => d.pts.map(r => { if (!r) return null; const a = pt(r, 11), b = pt(r, 12); if (a.v < .65 || b.v < .65) return null; const w = [pt(r, 15), pt(r, 16)].filter(q => q.v >= .3); return w.length ? Math.max(...w.map(q => q.y)) - (a.y + b.y) / 2 : null; }),
    // 手撐在地上不動：手腕的高度用最近 2 秒（前後）的中位數
    anchor: d => { const wy = d.pts.map(r => { if (!r) return null; const w = [pt(r, 15), pt(r, 16)].filter(q => q.v >= .3); return w.length ? Math.max(...w.map(q => q.y)) : null; });
        return d.pts.map((r, i) => { if (!r) return null; const a = pt(r, 11), b = pt(r, 12); if (a.v < .65 || b.v < .65) return null; const near = wy.slice(Math.max(0, i - 60), i + 1).filter(v => v !== null); return near.length ? med(near) - (a.y + b.y) / 2 : null; }); }
};
const TH = [[.85, .92], [.8, .9], [.75, .9], [.75, .85], [.7, .85], [.65, .85], [.65, .8], [.6, .8], [.55, .75]];
for (const side of ['A', 'B']) for (const [name, f] of Object.entries(SIG)) {
    const hs = sets.map(s => [s, s.sides[side] && f(s.sides[side])]);
    console.log(side, name.padEnd(9), TH.map(([down, up]) => { let ok = 0, over = 0, n = 0, diff = 0; for (const [s, h] of hs) { if (!h) continue; n++; const c = count(h, { down, up }) ?? 0; if (c === s.reps) ok++; else { diff += Math.abs(c - s.reps); if (c > s.reps) over++; } } return `${down}/${up} ${ok}/${n}(多${over},差${diff})`; }).join('  '));
}
const site = side => sets.reduce((k, s) => k + (s.sides[side]?.reps.length === s.reps), 0);
console.log('網站現在 A', site('A'), 'B', site('B'));
