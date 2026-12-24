// 實測報表「還沒錄到的」的截圖：用合成的實測檔。node report_shot.mjs <工作資料夾> <輸出前綴>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const [root, out] = process.argv.slice(2), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const { syntheticSet } = await import(root + '/tests/synthetic-sets.mjs');
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split(/[?#]/)[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
await new Promise(ok => srv.on('listening', ok));
const files = [syntheticSet('A', 'squat', 'good'), syntheticSet('A', 'squat', 'lean'), syntheticSet('B', 'plank', 'good')].map(f => ({ name: f.name, mimeType: 'application/json', buffer: Buffer.from(f.text) }));
const b = await chromium.launch();
for (const [w, h] of [[390, 844], [1100, 800]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(`http://127.0.0.1:${srv.address().port}/report.html`);
    await p.setInputFiles('#fileInput', files);
    await p.waitForFunction(() => /^(已分析|沒有可以分析)/.test(document.getElementById('loadStatus').textContent), null, { timeout: 50000 });
    console.log(w, await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('#missingList li')].map(e => e.textContent)].join(' ｜ ')), errs.join());
    await p.locator('#result section').first().screenshot({ path: `${out}_${w}.png` });
    await c.close();
}
await b.close(); srv.close();
