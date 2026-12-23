// 首頁的示意圖、深蹲的示範（蹲到底）：電腦、手機各一張
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { join, extname } from 'node:path';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); const [, , W, OUT] = process.argv;
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2' };
const srv = createServer(async (q, r) => { try { let n = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (n === '/') n = '/index.html'; const b = await readFile(join(W, n)); r.writeHead(200, { 'content-type': T[extname(n)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
await new Promise(d => srv.once('listening', d)); const base = 'http://localhost:' + srv.address().port, b = await chromium.launch();
for (const [name, w, h] of [['pc', 1280, 800], ['phone', 390, 844]]) { const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', serviceWorkers: 'block' }), p = await c.newPage(); await p.goto(base + '/', { waitUntil: 'load' }); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}_${name}.png` }); await c.close(); }
await b.close(); srv.close();
