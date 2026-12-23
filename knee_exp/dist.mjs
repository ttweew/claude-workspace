// 每一下的 rep.knees（兩膝是兩腳的幾 %）分布。node dist.mjs <專案> <名字> <檔案…>
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [repo, name, ...src] = process.argv.slice(2), imp = p => import(pathToFileURL(repo + '/' + p).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'); const v = [], bad = [];
for (const f of src) { let p; try { p = parseRecording(readFileSync(f, 'utf8')); } catch { continue; }
  for (const r of (await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: 'squat' })).reps) if (Number.isFinite(r.knees)) (r.errors.includes('cave') ? bad : v).push(r.knees); }
v.sort((a, b) => a - b); const q = k => v[Math.min(v.length - 1, Math.floor(v.length * k))];
console.log(name.padEnd(14), 'n', v.length, '最小', v[0], '5%', q(.05), '25%', q(.25), '中間', q(.5), '75%', q(.75), '95%', q(.95), '最大', v.at(-1), '內夾', bad.sort((a, b) => a - b).join(' '));
