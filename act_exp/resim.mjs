// 只重做模擬的人那幾列：node resim.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const W = process.argv[2], T = await import(pathToFileURL(join(W, 'tools/real-activity.mjs')).href), F = join(W, 'tools/data/activity-rows.json');
const rows = T.readRowsTable(readFileSync(F, 'utf8')).filter(r => r.k !== 'sim').filter((r, i, a) => !(r.k === 'rest' && r.x.tiltRange >= 40 && i % 2)); rows.push(...await T.simRows({ every: 12 }));
writeFileSync(F, JSON.stringify(T.rowsTable(rows)).replaceAll('],["', '],\n["') + '\n'); console.log(rows.length, JSON.stringify(T.countRows(rows)));
