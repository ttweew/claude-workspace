// 用網站的程式數 MM-Fit 的一種動作：node site.mjs <專案> <動作 lunges|squats> <哪些錄影 pick|held|all> [d 列出數錯的]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [W, EX, WHO, D] = process.argv.slice(2);
const { parseRecording, analyzeRecording, VIEW_CODES } = await import(pathToFileURL(join(W, 'js/data/replay-core.js')).href);
const REC = S + '/datasets/mmfit/rec2', LAB = S + '/datasets/mmfit/labels', workout = EX === 'lunges' ? 'lunge' : 'squat';
const pick = w => Number(w.slice(1)) <= 8, gt = new Map();
for (const f of await readdir(LAB)) for (const l of (await readFile(join(LAB, f), 'utf8')).split('\n')) { const [a, b, n, ex] = l.trim().split(','); if (ex === EX) gt.set(`${f.slice(0, 3)}_${a}`, Number(n)); }
for (const side of ['A', 'B']) { const re = new RegExp(`^(w\\d{2})_${EX}_(\\d+)_${side}\\.json$`), by = {}, bad = []; let ok = 0, n = 0, over = 0, sum = 0, tot = 0, fr = 0;
  for (const f of (await readdir(REC)).filter(f => re.test(f)).sort()) { const [, w, s] = re.exec(f); if (WHO === 'pick' ? !pick(w) : WHO === 'held' ? pick(w) : false) continue; const g = gt.get(`${w}_${s}`); if (!g) continue;
    let p; try { p = parseRecording(await readFile(join(REC, f), 'utf8')); } catch { continue; } if (process.env.EVERY) p.frames = p.frames.filter((_, i) => i % Number(process.env.EVERY) === 0);
    const r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout }), c = {}; for (const v of r.view) { const x = VIEW_CODES[v]; if (x) c[x] = (c[x] || 0) + 1; } const view = Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'none', k = r.reps.length;
    n++; tot += g; sum += k; fr += r.reps.filter(x => x.front).length; by[view] ??= [0, 0, 0, 0]; by[view][1]++; by[view][2] += k; by[view][3] += g; if (k === g) { ok++; by[view][0]++; } else { if (k > g) over++; bad.push(`${w}/${s} ${view} 標${g} 數${k}`); } }
  console.log(`${side} 剛好 ${ok}/${n}　多數 ${over} 組　共 ${sum}/${tot}（只數次數 ${fr}）`, JSON.stringify(by)); if (D) console.log('   ', bad.join('｜')); }
