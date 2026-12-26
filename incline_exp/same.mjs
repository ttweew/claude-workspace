// 選伏地挺身時，改之前、改之後數到的每一下一不一樣。node same.mjs <舊的專案> <新的專案> <資料夾> <檔名的規則> [第幾份/共幾份] [動作=pushup]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const [, , A, B, DIR, RE, PART = '0/1', KIND = 'pushup'] = process.argv, [k, n] = PART.split('/').map(Number), load = async W => { const imp = p => import(pathToFileURL(join(W, p)).href); return { ...(await imp('js/data/replay-core.js')), ...(await imp('js/skeleton/pipeline.js')), ...(await imp('js/analysis/tracker.js')) }; };
const a = await load(A), b = await load(B), run = (m, text) => { const p = m.parseRecording(text), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new m.PosePipeline(), tr = new m.WorkoutTracker(KIND); for (const f of p.frames) tr.update(pipe.process(f.raw, f.t, w, h), f.t); return tr.items; };
const files = readdirSync(DIR).filter(f => new RegExp(RE).test(f)).sort().filter((_, i) => i % n === k); let same = 0, na = 0, nb = 0, bad = 0;
for (const f of files) { let x, y; try { const text = readFileSync(join(DIR, f), 'utf8'); x = run(a, text); y = run(b, text); } catch (e) { bad++; continue; } na += x.length; nb += y.length; if (JSON.stringify(x) === JSON.stringify(y)) same++; else console.log('不一樣', f, x.length, '→', y.length); }
console.log(`${PART} ${KIND} ${files.length} 段：一模一樣 ${same}，讀不了 ${bad}，數到 ${na} → ${nb} 下`);
