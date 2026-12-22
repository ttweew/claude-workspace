// 當下說的錯，是什麼時候說的：node when.mjs <專案> <動作> <A|B> <資料夾::檔名規則> …
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readdirSync, readFileSync } from 'node:fs';
const [, , W, w, M, ...DIRS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
for (const spec of DIRS) { const [dir, re] = spec.split('::'), out = {}; let sets = 0, noisy = 0, reps = 0, clean = 0;
  for (const f of readdirSync(dir).filter(f => f.endsWith(`_${M}.json`) && new RegExp(re).test(f))) { const p = parseRecording(readFileSync(join(dir, f), 'utf8')), pipe = new PosePipeline(), tr = new WorkoutTracker(w), ev = []; pipe.nearByFacing = M === 'B'; sets++;
    for (const x of p.frames) { const o = pipe.process(x.raw, x.t, p.meta.videoWidth, p.meta.videoHeight), u = tr.update(o, x.t); for (const e of u.form.started || []) ev.push({ id: e.id, t: x.t / 1000, view: o?.view.view }); }
    const items = tr.items, a = items.length ? items[0].start : Infinity, b = items.length ? items.at(-1).end : Infinity; reps += items.length; let bad = 0;
    for (const e of ev) { const at = items.find(r => e.t >= r.start && e.t <= r.end + .05), k = !items.length ? '整段沒數到' : at ? (at.errors.includes(e.id) ? '那一下有記' : at.front ? '只數次數的那一下' : '那一下沒記') : e.t < a ? '第一下之前' : e.t > b ? '最後一下之後' : '兩下之間'; (out[k] ??= {})[e.id] = (out[k][e.id] || 0) + 1; if (k !== '那一下有記') bad++; }
    if (bad) noisy++; }
  console.log(w, M, re, '｜組', sets, '下', reps, '｜說了、總結沒記的組', noisy, '｜', Object.entries(out).map(([k, v]) => k + ' ' + Object.entries(v).map(([i, n]) => i + n).join('+')).join('　')); }
