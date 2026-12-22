import { load, pt, pctl, inside } from './lib.mjs';
const sets = load(process.argv[2]); const s = sets.find(x => x.w === 'w00' && x.start === 8770);
for (const side of ['A','B']) { const d = s.sides[side]; const v = [];
  let nulls = 0, lowS = 0, lowW = 0, out = 0;
  d.pts.forEach((r, i) => { if (!r) { nulls++; return; } const a = pt(r, 11), b = pt(r, 12), l = pt(r, 15), q = pt(r, 16); if (a.v < .65 || b.v < .65) lowS++; if (l.v < .65 && q.v < .65) lowW++; if (!inside(a) || !inside(b)) out++; if (i % 30 === 0) v.push([i, a.y.toFixed(2), b.y.toFixed(2), a.v, b.v, l.y.toFixed(2), q.y.toFixed(2), l.v, q.v].join(',')); });
  console.log(side, 'frames', d.pts.length, 'null', nulls, 'lowShoulder', lowS, 'lowWrist', lowW, 'outside', out); console.log(v.slice(0, 12).join('\n')); }
