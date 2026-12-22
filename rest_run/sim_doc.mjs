import { pathToFileURL } from 'node:url';
for (const [tag, R, up] of [['old', process.argv[2] + '/rest_run/site', 160], ['new', '/home/user/claude-workspace', 150]]) {
  const M = await import(pathToFileURL(R + '/js/analysis/similarity.js').href);
  const curve = (min, seconds, hold = 0.4, top = 168) => { const out = [], ease = t => t * t * (3 - 2 * t), half = (seconds) / 2; for (let t = 0; t <= seconds + hold + 1e-9; t += 1 / 30) { const d = t < half ? ease(t / half) : t < half + hold ? 1 : ease(Math.max(0, (seconds + hold - t) / half)); out.push({ t, v: top + (min - top) * d }); } return out; };
  const cut = s => { const a = s.findIndex(x => x.v < up), b = s.length - [...s].reverse().findIndex(x => x.v < up); return s.slice(Math.max(0, a - 1), b + 1); };
  console.log(tag, '85°', M.repSimilarity('squat', cut(curve(85, 2.6))), 'hold 2s', M.repSimilarity('squat', cut(curve(85, 2.6, 2))), '100°', M.repSimilarity('squat', cut(curve(100, 2.6))), '110°', M.repSimilarity('squat', cut(curve(110, 2.6))), '125°', M.repSimilarity('squat', cut(curve(125, 2.6))));
}
