// 真人兩下之間在上面停多久：連續做的時候，「不動」的規則會不會以為他停下來了。node still.mjs <專案> <動作> <資料夾> <檔名包含> <第幾份> <共幾份>
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, WK, DIR, HAS, K = '0', N = '1'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { hipsOf, chestOf } = await imp('js/analysis/settled.js');
const files = readdirSync(DIR).filter(f => f.includes(HAS) && f.endsWith('.json')).filter((x, i) => i % +N === +K);
const TOL = [.03, .04, .05, .06, .08, .12], MS = [600, 800, 1000, 1200], hit = {}, before = {}; let gaps = 0, starts = 0;
for (const t of TOL) for (const m of MS) { hit[t + '/' + m] = 0; before[t + '/' + m] = 0; }
for (const f of files) {
    const r = parseRecording(readFileSync(join(DIR, f), 'utf8')), pipe = new PosePipeline(), tr = new WorkoutTracker(WK), w = r.meta?.videoWidth || 1280, h = r.meta?.videoHeight || 720, rows = [];
    for (const fr of r.frames) { const p = pipe.process(fr.raw, fr.t, w, h); tr.update(p, fr.t); const a = p && hipsOf(p.landmarks), b = p && chestOf(p.landmarks); rows.push(a && b ? { t: fr.t, hx: a.x * w, hy: a.y * h, cx: b.x * w, cy: b.y * h, len: Math.hypot((a.x - b.x) * w, (a.y - b.y) * h) } : { t: fr.t, no: true }); }
    const reps = tr.items; if (reps.length < 2) continue;
    // 兩下之間：上一下的最低點到下一下的最低點
    const low = reps.map(x => (x.bottom ?? (x.start + x.end) / 2) * 1000), still = (a, b, tol, ms) => { const list = rows.filter(q => q.t >= a && q.t <= b); for (let i = 0; i < list.length; i++) { const at = list[i]; if (at.no) continue; let j = i, ok = false; while (j >= 0 && !list[j].no && Math.hypot(list[j].hx - at.hx, list[j].hy - at.hy) <= tol * at.len && Math.hypot(list[j].cx - at.cx, list[j].cy - at.cy) <= tol * at.len) { if (at.t - list[j].t >= ms) { ok = true; break; } j--; } if (ok) return true; } return false; };
    for (let i = 1; i < low.length; i++) { gaps++; for (const t of TOL) for (const m of MS) if (still(low[i - 1], low[i], t, m)) hit[t + '/' + m]++; }
    const s0 = Math.max(rows[0].t, low[0] - 5000); if (low[0] - rows[0].t > 2500) { starts++; for (const t of TOL) for (const m of MS) if (still(s0, low[0], t, m)) before[t + '/' + m]++; }
}
console.log(JSON.stringify({ gaps, starts, hit, before }));
