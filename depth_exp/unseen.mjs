// 總結有記、當下畫面沒出現過的錯：node unseen.mjs <專案> <動作> <A|B> <資料夾::規則> …
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readdirSync, readFileSync } from 'node:fs';
const [, , W, w, M, ...DIRS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
for (const spec of DIRS) { const [dir, re] = spec.split('::'); let rec = 0, unseen = 0; const ids = {}, delay = [];
  for (const f of readdirSync(dir).filter(f => f.endsWith(`_${M}.json`) && new RegExp(re).test(f))) { const p = parseRecording(readFileSync(join(dir, f), 'utf8')), pipe = new PosePipeline(), tr = new WorkoutTracker(w), shown = []; pipe.nearByFacing = M === 'B';
    for (const x of p.frames) { const o = pipe.process(x.raw, x.t, p.meta.videoWidth, p.meta.videoHeight), u = tr.update(o, x.t); if (u.form.errors.length) shown.push([x.t / 1000, u.form.errors.map(e => e.id)]); }
    for (const r of tr.items) for (const e of r.errors) { rec++; if (!shown.some(([t, l]) => t >= r.start && t <= r.end + .05 && l.includes(e))) { unseen++; ids[e] = (ids[e] || 0) + 1; } } }
  console.log(w, M, re, '｜總結記的錯', rec, '當下沒出現過', unseen, JSON.stringify(ids)); }
