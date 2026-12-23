// 研究成果頁的兩段：電腦、手機、深淺色（?）各截一張：node shot_results.mjs <專案> <輸出前綴>
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { join, extname } from 'node:path';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); const [, , W, OUT, sel = '#standards,#depth'] = process.argv;
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json' };
const srv = createServer(async (q, r) => { try { const p = join(W, decodeURIComponent(new URL(q.url, 'http://x').pathname)); const b = await readFile(p); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
await new Promise(d => srv.once('listening', d)); const base = 'http://localhost:' + srv.address().port;
const b = await chromium.launch();
for (const [name, w, h] of [['pc', 1100, 900], ['phone', 390, 844]]) { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.goto(base + '/results.html', { waitUntil: 'load' }); let i = 0;
    for (const s of sel.split(',')) { const l = p.locator(s); await l.screenshot({ path: `${OUT}_${name}_${i++}.png` }); }
    console.log(name, '橫向捲動', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await p.close(); }
await b.close(); srv.close();
