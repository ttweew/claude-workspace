// 弓箭步：畫面處理只做一次，再用不同的規則數很多次：node grid.mjs <專案> <動作> <pick|held|all> <A|B> <規則清單 js 檔> 
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [W, EX, WHO, side, RULES, D] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording } = await at('js/data/replay-core.js'), { PosePipeline } = await at('js/skeleton/pipeline.js'), { WORKOUTS } = await at('js/analysis/workouts.js');
const { variants } = await import(pathToFileURL(RULES).href); const vs = await variants(at, EX);
const REC = S + '/datasets/mmfit/rec2', LAB = S + '/datasets/mmfit/labels', pick = w => Number(w.slice(1)) <= 8, gt = new Map();
for (const f of await readdir(LAB)) for (const l of (await readFile(join(LAB, f), 'utf8')).split('\n')) { const [a, b, n, ex] = l.trim().split(','); if (ex === EX) gt.set(`${f.slice(0, 3)}_${a}`, Number(n)); }
const re = new RegExp(`^(w\\d{2})_${EX}_(\\d+)_${side}\\.json$`), tot = vs.map(() => ({ ok: 0, n: 0, over: 0, diff: 0, bad: [] }));
for (const f of (await readdir(REC)).filter(f => re.test(f)).sort()) { const [, w, s] = re.exec(f); if (WHO === 'pick' ? !pick(w) : WHO === 'held' ? pick(w) : false) continue; const g = gt.get(`${w}_${s}`); if (!g) continue;
  let p; try { p = parseRecording(await readFile(join(REC, f), 'utf8')); } catch { continue; } const pipe = new PosePipeline(); pipe.nearByFacing = side === 'B'; const ps = p.frames.map(x => { const q = pipe.process(x.raw, x.t, p.meta.videoWidth, p.meta.videoHeight); return [q ? { ...q, landmarks: q.landmarks.map(z => ({ ...z })), angles: { ...q.angles }, view: { ...q.view } } : null, x.t]; });
  vs.forEach((v, i) => { const c = v.make(WORKOUTS); for (const [q, t] of ps) c.update(q, t); const k = c.reps.length, o = tot[i]; o.n++; if (k === g) o.ok++; else { if (k > g) o.over++; o.diff += Math.abs(k - g); o.bad.push(`${w}/${s}:${k}`); } }); }
vs.forEach((v, i) => console.log(`${side} ${tot[i].ok}/${tot[i].n} 多${tot[i].over} 差${tot[i].diff}　${v.name}${D ? '　' + tot[i].bad.join(' ') : ''}`));
