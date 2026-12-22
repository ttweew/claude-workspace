// 研究成果頁存成 PDF（看列印的樣子）：node pdf.mjs <專案資料夾> <輸出.pdf>；另外用列印的樣式截圖
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [root, out, page = 'results.html', bg = '0'] = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (q, r) => {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try { const b = await readFile(join(root, p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise(ok => server.once('listening', ok));
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 900 } });
await p.goto(`http://127.0.0.1:${server.address().port}/${page}`); await p.waitForTimeout(300);
await p.pdf({ path: out, format: 'A4', printBackground: bg === '1', margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } });
await b.close(); server.close(); console.log('ok');
