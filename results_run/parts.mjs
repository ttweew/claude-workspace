// 研究成果頁一段一段截：node parts.mjs <專案資料夾> <輸出前綴> <寬> <選擇器…>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [root, out, width, ...sels] = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (q, r) => {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try { const b = await readFile(join(root, p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise(ok => server.once('listening', ok));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: Number(width), height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'zh-TW' });
const p = await ctx.newPage();
await p.goto(`http://127.0.0.1:${server.address().port}/results.html`); await p.waitForTimeout(300);
let i = 0;
for (const s of sels) { await p.locator(s).first().screenshot({ path: `${out}_${++i}.png` }); const b = await p.locator(s).first().boundingBox(); console.log(i, s, Math.round(b.width), Math.round(b.height)); }
await browser.close(); server.close();
