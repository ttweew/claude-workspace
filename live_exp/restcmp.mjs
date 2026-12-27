// 休息片段（沒有在做）：重新找人開、關各數到幾下。node restcmp.mjs <專案> <清單> <資料夾…>
import { readFileSync, existsSync } from 'node:fs'; import { join, basename } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, LIST, ...DIRS] = process.argv.slice(2), { parseRecording, analyzeRecording } = await import(pathToFileURL(join(W, 'js/data/replay-core.js')).href); const tot = {};
for (const line of readFileSync(LIST, 'utf8').trim().split('\n')) { const [n, wk] = line.trim().split(' '), row = []; if (!DIRS.every(d => existsSync(join(d, `${n}@${wk}_A.json`)))) { console.log('還沒跑完', line); continue; }
  for (const d of DIRS) { const f = join(d, `${n}@${wk}_A.json`), t = readFileSync(f, 'utf8'), p = parseRecording(t), r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: wk }), again = (JSON.parse(t).again || []).length, k = basename(d) + ' ' + wk; tot[k] ||= { 段: 0, 多數: 0, 重找: 0 }; tot[k].段++; tot[k].多數 += r.reps.length; tot[k].重找 += again; row.push(r.reps.length + (again ? `（重找 ${again}）` : '')); }
  if (new Set(row.map(x => parseInt(x))).size > 1 || row.some(x => parseInt(x) > 0)) console.log(line.padEnd(36), DIRS.map((d, i) => basename(d) + ' ' + row[i]).join(' ｜ ')); }
console.table(tot);
