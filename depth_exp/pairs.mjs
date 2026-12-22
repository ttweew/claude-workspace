// 伏地挺身每一下：手肘最低的角度、肩膀最低降到撐直的幾成：node pairs.mjs <專案> <輸出 json> <資料夾:類型…>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const [, , W, OUT, ...DIRS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PressCounter } = await imp('js/analysis/press-count.js'), { hipSag, measure } = await imp('js/analysis/form.js');
const rows = [];
for (const spec of DIRS) { const [dir, kind] = spec.split('::'), files = readdirSync(dir).filter(f => /_[AB]\.json$/.test(f) && /push/.test(f));
  for (const f of files) { const p = parseRecording(readFileSync(join(dir, f), 'utf8')), M = f.at(-6), pipe = new PosePipeline(), tr = new WorkoutTracker('pushup'), pr = new PressCounter(), tr_ = []; pipe.nearByFacing = M === 'B';
    const views = []; for (const x of p.frames) { const o = pipe.process(x.raw, x.t, p.meta.videoWidth, p.meta.videoHeight); if (o && M === 'B') o.near = o.near; tr.update(o, x.t); const q = pr.update(o ? o.landmarks : null, x.t, p.meta.videoWidth / p.meta.videoHeight); tr_.push([x.t, q.ratio]); views.push([x.t, o ? o.view.view : null, o ? o.view.ratio : null]); }
    const reps = tr.counter.reps; reps.forEach((r, i) => { const it = tr.items[i] || {}; const s = r.start * 1000, e = r.end * 1000, rr = tr_.filter(([t, v]) => t >= s && t <= e && v !== null).map(a => a[1]), vv = views.filter(([t, v]) => t >= s && t <= e && v).map(a => a[1]); const cnt = {}; vv.forEach(v => cnt[v] = (cnt[v] || 0) + 1);
      rows.push({ kind, f: f.slice(0, -7), M, n: i + 1, front: !!r.front, min: r.min ?? null, ratio: rr.length ? Math.min(...rr) : null, minRatio: r.minRatio ?? null, view: Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null, errors: it.errors || [], sec: (e - s) / 1000 }); }); } }
writeFileSync(OUT, JSON.stringify(rows)); console.log(rows.length, '下', rows.filter(r => !r.front).length, '有手肘');
