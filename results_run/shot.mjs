// 研究成果頁截圖：node shot.mjs <專案資料夾> <輸出前綴> [寬 高 倍率]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [root, out, page = 'results.html'] = process.argv.slice(2);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const server = createServer(async (q, r) => {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try { const b = await readFile(join(root, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); }
    catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise(ok => server.once('listening', ok));
const url = `http://127.0.0.1:${server.address().port}/${page}`;
const browser = await chromium.launch();
for (const [name, w, h] of [['pc', 1280, 900], ['ph', 390, 844], ['xs', 320, 640]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'zh-TW' });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 160)));
    await p.goto(url); await p.waitForTimeout(300);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const height = await p.evaluate(() => document.documentElement.scrollHeight);
    await p.screenshot({ path: `${out}_${name}.png`, fullPage: true });
    console.log(name, w, 'page height', height, 'overflow', over, errors.length ? errors : 'no errors');
    await ctx.close();
}
await browser.close(); server.close();
