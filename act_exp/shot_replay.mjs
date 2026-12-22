// 重播分析頁截圖：node shot_replay.mjs <專案> <輸出前面> <錄製檔|demo> [寬…]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT, FILE, ...ws] = process.argv, H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href);
process.chdir(W); const site = await H.serve(), browser = await H.launch();
for (const w of (ws.length ? ws : ['390', '1280']).map(Number)) {
    const { page, context } = await H.open(browser, [], { width: w, height: w < 500 ? 844 : 900, mobile: w < 500 });
    await page.goto(site.base + 'replay.html' + (FILE === 'demo' ? '?demo' : ''));
    if (FILE !== 'demo') await page.setInputFiles('#fileInput', FILE);
    await page.waitForFunction(() => /^已讀取/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    await page.waitForTimeout(700);
    const top = await page.evaluate(() => { const r = document.getElementById('squatCard').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, wide: document.documentElement.scrollWidth, errors: window.__errors || [] }; });
    console.log(w, JSON.stringify(top), page.errors);
    await page.screenshot({ path: OUT + '_' + w + '.png', clip: { x: 0, y: top.top - 8, width: w, height: Math.min(top.h + 16, 2600) }, fullPage: true });
    await context.close();
}
await browser.close(); await site.close();
