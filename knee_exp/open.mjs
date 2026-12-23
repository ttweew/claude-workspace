// 真人正對手機、做對的深蹲：站直 → 蹲到底，膝蓋往外多少（一邊、腿長的比例）、腳多寬
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [repo, name, ...src] = process.argv.slice(2), imp = p => import(pathToFileURL(repo + '/' + p).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'); const out = [], feet = [], low = [], std = [], hip = [];
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }, q = (a, k) => { const s = [...a].sort((x, y) => x - y); return +s[Math.floor((s.length - 1) * k)].toFixed(3); };
for (const f of src) { let p; try { p = parseRecording(readFileSync(f, 'utf8')); } catch { continue; } const W = p.meta.videoWidth, H = p.meta.videoHeight;
  for (const r of (await analyzeRecording(p, W, H, { workout: 'squat' })).reps) { if (!r.front || !Number.isFinite(r.knees)) continue;
    const near = t => p.frames.filter(x => x.raw && Math.abs(x.t / 1000 - t) < 0.12).map(x => x.raw), g = (l, a, b) => Math.abs(l[a].x - l[b].x) * W, y = (l, a, b) => (l[a].y + l[b].y) / 2 * H;
    const top = near(r.start), bot = near(r.bottom); if (!top.length || !bot.length) continue;
    const leg = med(top.map(l => y(l, 27, 28) - y(l, 23, 24))); if (!(leg > 0)) continue;
    std.push(med(top.map(l => g(l, 25, 26) - g(l, 27, 28))) / 2 / leg); low.push(med(bot.map(l => g(l, 25, 26) - g(l, 27, 28))) / 2 / leg);
    out.push((med(bot.map(l => g(l, 25, 26))) - med(top.map(l => g(l, 25, 26)))) / 2 / leg); feet.push(med(bot.map(l => g(l, 27, 28))) / leg); hip.push(med(bot.map(l => g(l, 23, 24))) / leg); } }
for (const [k, a] of [['蹲到底比站直往外', out], ['站直：膝比腳', std], ['蹲到底：膝比腳', low], ['腳寬', feet], ['屁股寬', hip]]) console.log(name, k, 'n', a.length, '25%', q(a, .25), '中間', q(a, .5), '75%', q(a, .75));
