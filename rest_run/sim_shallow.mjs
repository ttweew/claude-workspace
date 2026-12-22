import { pathToFileURL } from 'node:url';
const S = process.argv[2];
const O = await import(pathToFileURL(S + '/rest_run/site/js/analysis/similarity.js').href), N = await import(pathToFileURL('/home/user/claude-workspace/js/analysis/similarity.js').href);
const curve = (min, seconds, top) => { const out = [], n = Math.round(seconds * 30); for (let i = 0; i <= n; i++) { const x = i / n, d = x < 0.5 ? x * 2 : (1 - x) * 2, e = d * d * (3 - 2 * d); out.push({ t: i / 30, v: top + (min - top) * e }); } return out; };
const cut = (s, up) => { const a = s.findIndex(x => x.v < up), b = s.length - [...s].reverse().findIndex(x => x.v < up); return s.slice(Math.max(0, a - 1), b + 1); };
for (const [id, tops, ups, mins] of [['squat', [168, 175], [160, 150], [85, 95, 105, 115, 125, 135]], ['pushup', [164, 172], [150, 140], [80, 90, 100, 110, 118]]])
  for (const top of tops) console.log(id, 'top', top, mins.map(m => `${m}°: ${O.repSimilarity(id, cut(curve(m, 2.4, top), ups[0]))}→${N.repSimilarity(id, cut(curve(m, 2.4, top), ups[1]))}`).join('  '));
