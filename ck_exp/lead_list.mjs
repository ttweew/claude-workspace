import { readFileSync } from 'node:fs';
const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
const isFront = r => r.deep.filter(q => q.view === 'front').length * 2 > r.deep.length;
const rule = r => med(r.deep.map(q => 2 * q.kneeY + (q.view === 'front' ? q.ankY * q.back : q.ankX * q.facing)));
const [A, B] = ['A', 'B'].map(e => JSON.parse(readFileSync(new URL('./mm_' + e + '.json', import.meta.url))));
for (const a of A) { const b = B.find(x => x.f.replace('_B', '_A') === a.f); const s = x => x.reps.map(r => { const v = rule(r); return v > 0 ? 'L' : v < 0 ? 'R' : '－'; }).join('');
  const alt = q => { const ok = [0, 1].map(k => [...q].filter((c, i) => c === ((i + k) % 2 ? 'R' : 'L')).length); return Math.max(...ok) === q.length; };
  const sa = s(a), sb = s(b); if (alt(sa) && alt(sb)) continue;
  console.log(a.f.replace('_A.json', ''), a.reps.filter(isFront).length * 2 > a.reps.length ? '正面' : '側面', 'MP', sa, a.reps.map(r => rule(r).toFixed(1)).join(' '), '｜YOLO', sb, b.reps.map(r => rule(r).toFixed(1)).join(' '), '｜往下', a.reps.map(r => r.drop).join(' ')); }
