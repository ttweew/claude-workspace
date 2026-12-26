// 撐桌子的每一下：標註說對不對、網站說的錯誤。node errs.mjs <專案> <odd|even|all> [side]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24', [, , W, WHO, VIEW = 'side'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'); const tab = {};
for (const s of JSON.parse(readFileSync(D + '/sets.json', 'utf8')).filter(s => s.exercise === 3 && s.view === VIEW && (WHO === 'all' || (s.person % 2 ? 'odd' : 'even') === WHO) && existsSync(D + '/rec/' + s.name + '.json'))) {
  const p = parseRecording(readFileSync(D + '/rec/' + s.name + '.json', 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), tr = new WorkoutTracker('pushup'); for (const f of p.frames) tr.update(pipe.process(f.raw, f.t, w, h), f.t);
  const line = s.reps.map(r => { const a = (r.first - s.from) / 30, z = (r.last - s.from) / 30, hit = tr.items.find(q => q.bottom >= a - 0.2 && q.bottom <= z + 0.2), key = (r.correct ? '對' : '錯') + (hit ? (hit.front ? '｜只數' : '｜' + (hit.errors.join('+') || '沒說') + '｜' + hit.depth) : '｜漏'); tab[key] = (tab[key] || 0) + 1; return (r.correct ? '對' : '錯') + (hit ? (hit.front ? '·' : hit.errors.join('+') || 'o') + (hit.min ? Math.round(hit.min) : '') : 'x'); });
  console.log('人' + s.person, line.join(' ')); }
console.log(tab);
