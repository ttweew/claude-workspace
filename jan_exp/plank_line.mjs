// 棒式：只調兩條門檻（塌腰、屁股太高），一次留一個人不看，考他：和「AI 加上真人再教一次」比，哪一個比較值得
import { readFile } from 'node:fs/promises';
const [W, EC] = process.argv.slice(2), m = p => import(W + '/' + p);
const { analyzeAll, subjectCodes } = await m('tools/ec3d.mjs'), { checkSequence } = await m('tools/ec3d-convert.mjs');
const data = JSON.parse(await readFile(EC, 'utf8')), codes = subjectCodes(data.sequences.filter(s => checkSequence(s) === null)), ec = [];
for (const r of (await analyzeAll(data.sequences, { codes })).results) if (r.workout === 'plank' && r.items.length === 1 && r.info.truth && r.subject) ec.push({ p: r.subject, truth: r.info.truth, sag: r.items[0].features.sag, pike: r.items[0].features.pike });
const miss = ec.filter(r => r.sag === null || r.pike === null); console.log('量不到身體彎的', miss.length, JSON.stringify(miss.slice(0, 3)));
const q = (a, f) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
for (const t of ['good', 'sag', 'pike']) for (const p of ['E1', 'E2', 'E3', 'E4']) { const x = ec.filter(r => r.truth === t && r.p === p).filter(r => r.pike !== null).map(r => r.pike); if (x.length) console.log(t, p, x.length + ' 次', '身體彎的角度（正是屁股高、負是塌）最小', q(x, 0).toFixed(1), '中間', q(x, .5).toFixed(1), '最大', q(x, 1).toFixed(1)); }
const say = (r, s, k) => (r.sag !== null && r.sag >= s ? 'sag' : r.pike !== null && r.pike >= k ? 'pike' : 'good');
const fit = rows => { let best = [-1]; for (let s = 2; s <= 30; s += .5) for (let k = 5; k <= 50; k += .5) { const n = rows.filter(r => say(r, s, k) === r.truth).length; if (n > best[0]) best = [n, s, k]; } return best; };
let ok = 0; const by = {};
for (const p of ['E1', 'E2', 'E3', 'E4']) { const [n, s, k] = fit(ec.filter(r => r.p !== p)), mine = ec.filter(r => r.p === p); const h = mine.filter(r => say(r, s, k) === r.truth); ok += h.length; for (const r of mine) { const b = by[r.truth] ||= [0, 0]; b[1]++; if (say(r, s, k) === r.truth) b[0]++; } console.log('留', p, '：調成塌腰', s + '°', '屁股太高', k + '°', '考他', h.length + '／' + mine.length); }
console.log('一次留一個人調門檻：' + ok + '／' + ec.length + ' ' + (ok / ec.length * 100).toFixed(1) + '%', JSON.stringify(by));
