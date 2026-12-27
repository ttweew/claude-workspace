// 研究成果頁的 AI 那一段：手機 320、390 寬和電腦寬各一張，順便看有沒有超出
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { join, extname } from 'node:path';
const [W, OUT] = process.argv.slice(2), T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const s = createServer(async (q, r) => { try { const p = decodeURIComponent(q.url.split('?')[0]); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(await readFile(join(W, p))); } catch { r.writeHead(404); r.end(); } }).listen(0);
const b = await chromium.launch(), base = 'http://127.0.0.1:' + s.address().port + '/results.html';
for (const [name, width, height] of [['320', 320, 640], ['390', 390, 844], ['1280', 1280, 900]]) {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 1 }); await p.goto(base); await p.waitForTimeout(600);
    const h = p.locator('h3', { hasText: 'AI 判斷：和規則用同一把尺' }); await h.scrollIntoViewIfNeeded(); await h.evaluate(e => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70)); await p.waitForTimeout(300);
    console.log(name, '整頁多出', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'px；表格', await p.evaluate(() => { const t = document.querySelector('.ai-table'), w = t.closest('.table-wrap'); return t.scrollWidth + '／' + w.clientWidth; }));
    await p.screenshot({ path: OUT + '/ai_' + name + '.png' }); await p.close();
}
await b.close(); s.close();
