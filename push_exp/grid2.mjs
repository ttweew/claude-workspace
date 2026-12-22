// w00～w08：看「掉下去多少、回來多少」：從最高點掉 P（手臂長的幾成）算下去，從最低點回來 F（掉的幾成、至少 P）算一下
import { load, pt, PICK, pctl } from './lib.mjs';
const sets = load(process.argv[2]).filter(s => PICK.has(s.w));
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const wristY = (r, v) => { const w = [pt(r, 15), pt(r, 16)].filter(q => q.v >= v); return w.length ? w : null; };
const SIG = {
    seenMean: d => d.pts.map(r => { if (!r) return null; const a = pt(r, 11), b = pt(r, 12); if (a.v < .65 || b.v < .65) return null; const w = wristY(r, .65); return w ? w.reduce((t, q) => t + q.y, 0) / w.length - (a.y + b.y) / 2 : null; }),
    lowWrist: d => d.pts.map(r => { if (!r) return null; const a = pt(r, 11), b = pt(r, 12); if (a.v < .65 || b.v < .65) return null; const w = wristY(r, .3); return w ? Math.max(...w.map(q => q.y)) - (a.y + b.y) / 2 : null; }),
    anchor: d => { const wy = d.pts.map(r => { const w = r && wristY(r, .3); return w ? Math.max(...w.map(q => q.y)) : null; });
        return d.pts.map((r, i) => { if (!r) return null; const a = pt(r, 11), b = pt(r, 12); if (a.v < .65 || b.v < .65) return null; const near = wy.slice(Math.max(0, i - 60), i + 1).filter(v => v !== null); return near.length ? med(near) - (a.y + b.y) / 2 : null; }); }
};
export function swing(h, { P, F, smooth = 5 }) {
    const half = smooth >> 1;
    const s = h.map((v, i) => { if (v === null) return null; const w = h.slice(Math.max(0, i - half), i + half + 1).filter(x => x !== null); return w.reduce((a, b) => a + b, 0) / w.length; });
    const sorted = s.filter(x => x !== null).sort((a, b) => a - b); if (sorted.length < 30) return null;
    const h0 = pctl(sorted, .95); if (!(h0 > 0)) return null;
    let n = 0, down = false, peak = -Infinity, valley = Infinity;
    for (const v of s) { if (v === null) continue;
        if (!down) { if (v > peak) peak = v; else if (v < peak - P * h0) { down = true; valley = v; } }
        else if (v < valley) valley = v; else if (v > valley + Math.max(P * h0, F * (peak - valley))) { down = false; n++; peak = v; } }
    return n;
}
const G = []; for (const P of [.15, .2, .25, .3, .35]) for (const F of [.5, .6, .7, .8]) G.push([P, F]);
for (const side of ['A', 'B']) for (const [name, f] of Object.entries(SIG)) {
    const hs = sets.map(s => [s, s.sides[side] && f(s.sides[side])]);
    console.log(side, name); for (const P of [.15, .2, .25, .3, .35]) console.log('   P', P, G.filter(g => g[0] === P).map(([p, F]) => { let ok = 0, over = 0, n = 0, diff = 0; for (const [s, h] of hs) { if (!h) continue; n++; const c = swing(h, { P: p, F }) ?? 0; if (c === s.reps) ok++; else { diff += Math.abs(c - s.reps); if (c > s.reps) over++; } } return `F${F} ${ok}/${n}(多${over},差${diff})`; }).join('  '));
}
