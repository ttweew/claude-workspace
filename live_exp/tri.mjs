// 同一批影片、幾個資料夾各數到幾下；正面那支手機數到幾下當參考。node tri.mjs <專案> <清單.txt> <Mendeley 骨架> <資料夾…>
import { readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import { join, basename } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, LIST, REC, ...DIRS] = process.argv.slice(2), { analyzeFile } = await import(pathToFileURL(join(W, 'tools/mendeley.mjs')).href);
const look = async (d, f, ex) => { const p = join(d, f + '_A.json'); if (!existsSync(p)) return null; const r = await analyzeFile(await readFile(p, 'utf8'), ex); return { n: r.items?.length ?? -1, bad: (r.items || []).filter(i => (i.errors || []).length).length }; };
const names = (await readFile(LIST, 'utf8')).trim().split('\n').map(s => s.trim()).filter(Boolean), tot = {}, near = {};
for (const x of names) { const ex = /squat/.test(x) ? 'squat' : 'push_up', f = await look(REC, x.replace(/_(side|diagonal|front)$/, '_front'), ex), row = await Promise.all(DIRS.map(d => look(d, x, ex)));
  const again = DIRS.map(d => { const p = join(d, x + '_A.json'); return existsSync(p) ? p : null; }); const marks = await Promise.all(again.map(async p => p ? (JSON.parse(await readFile(p, 'utf8')).meta.again || JSON.parse(await readFile(p, 'utf8')).again || []) : []));
  console.log(x.replace('subject_', 's').padEnd(26), '正面', String(f?.n ?? '-').padStart(3), ...DIRS.map((d, i) => `｜${basename(d)} ${row[i] ? String(row[i].n).padStart(3) + '（錯 ' + row[i].bad + '）' : ' - '}${marks[i].length ? ' 重找 ' + marks[i].join('、') : ''}`));
  DIRS.forEach((d, i) => { const t = tot[basename(d)] ||= { clips: 0, reps: 0, front: 0, off: 0, bad: 0 }; if (!row[i]) return; t.clips++; t.reps += row[i].n; t.front += f?.n ?? 0; t.off += Math.abs(row[i].n - (f?.n ?? row[i].n)); t.bad += row[i].bad; }); }
console.table(tot);
