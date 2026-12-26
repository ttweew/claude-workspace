// 漏掉的每一下：肩膀最低到幾成、手肘最彎幾度。node missed.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24', [, , W] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const all = []; for (const s of JSON.parse(readFileSync(D + '/sets.json', 'utf8')).filter(s => s.exercise === 3 && s.view === 'side')) {
  const p = parseRecording(readFileSync(D + '/rec/' + s.name + '.json', 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), tr = new WorkoutTracker('pushup'), rows = [];
  for (const f of p.frames) { const { count } = tr.update(pipe.process(f.raw, f.t, w, h), f.t), c = tr.counter, x = c.front.track.at(-1), H = c.front.fullHeight(); rows.push({ t: f.t / 1000, e: count?.value ?? null, r: x && H && x.t === f.t ? x.height / H : null, lean: x?.lean }); }
  for (const [i, r] of s.reps.entries()) { const a = (r.first - s.from) / 30, z = (r.last - s.from) / 30, n = tr.items.filter(q => q.bottom >= a - 0.2 && q.bottom <= z + 0.2).length, part = rows.filter(q => q.t >= a && q.t <= z), e = part.map(q => q.e).filter(v => v !== null), v = part.map(q => q.r).filter(v => v !== null);
    all.push({ who: s.person, i: i + 1, n, e: Math.min(...e), r: Math.min(...v), top: Math.max(...v), lean: part.filter(q => q.lean).length / part.length }); } }
for (const q of all.filter(q => q.n !== 1)) console.log(`人${q.who} 第 ${q.i} 下 數到 ${q.n}：手肘最彎 ${Math.round(q.e)}°、肩膀最低 ${(q.r).toFixed(2)}（這一下裡最高 ${q.top.toFixed(2)}）、斜著的格子 ${Math.round(q.lean * 100)}%`);
const ok = all.filter(q => q.n === 1), med = v => v.sort((a, b) => a - b)[v.length >> 1]; console.log('數對的', ok.length, '下：手肘最彎中位數', Math.round(med(ok.map(q => q.e))), '肩膀最低中位數', med(ok.map(q => q.r)).toFixed(2));
