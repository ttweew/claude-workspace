// 使用說明「錄影那天怎麼排」的截圖：node shot.mjs <工作資料夾> <輸出前綴>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const [root, out] = process.argv.slice(2), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split(/[?#]/)[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
await new Promise(ok => srv.on('listening', ok));
const b = await chromium.launch();
for (const [w, h] of [[390, 844], [320, 640], [1100, 800]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(`http://127.0.0.1:${srv.address().port}/help.html`);
    await p.waitForTimeout(400);
    const m = await p.evaluate(() => { const a = document.getElementById('tryCard').getBoundingClientRect(), d = document.getElementById('dayCard').getBoundingClientRect(), n = document.getElementById('dayCard').nextElementSibling.getBoundingClientRect(); return { gapAbove: Math.round(d.top - a.bottom), all: [...document.querySelectorAll('.task-card')].map(x => x.id + ' ' + Math.round(x.getBoundingClientRect().top - x.previousElementSibling.getBoundingClientRect().bottom)).join(', '), gapBelow: Math.round(n.top - d.bottom), over: document.documentElement.scrollWidth - innerWidth, text: document.getElementById('dayProgress').textContent }; });
    await p.locator('#dayCard').screenshot({ path: `${out}_${w}.png` });
    console.log(w, JSON.stringify(m), errs.join('|'));
    await c.close();
}
await b.close(); srv.close();
