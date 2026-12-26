// 只做某一種模擬題 → 加到資料表後面：node onlykind.mjs <專案> <種類> <幾份> <底表> <輸出>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const [, , W, KIND, N, BASE, OUT] = process.argv, { simRows, rowsTable, readRowsTable } = await import(pathToFileURL(join(W, 'tools/real-activity.mjs')).href);
const rows = await simRows({ varied: [[KIND, +N]], distances: [] }), base = readRowsTable(readFileSync(BASE, 'utf8')), c = {}; for (const r of rows) c[r.l] = (c[r.l] || 0) + 1;
writeFileSync(OUT, JSON.stringify(rowsTable([...base, ...rows]))); console.log(base.length, '+', rows.length, JSON.stringify(c));
