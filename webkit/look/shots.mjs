// 每一頁在兩種瀏覽器核心長什麼樣：node shots.mjs <存到哪> [寬]；用專案的測試工具打開，假 AI
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { launch, serve, open } = await import(pathToFileURL(process.cwd() + '/tests/browser/harness.mjs').href);
const out = process.argv[2], w = Number(process.argv[3] || 390); mkdirSync(out, { recursive: true });
const site = await serve(), browser = await launch();
for (const name of ['index', 'replay', 'help', 'report', 'compare', 'battle', 'protractor', 'results', 'rate', '404']) {
    const { context, page } = await open(browser, [], { width: w, height: 844, mobile: w < 800 });
    await page.goto(site.base + name + '.html'); await page.waitForLoadState('load'); await page.waitForTimeout(900);
    const m = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, over: document.documentElement.scrollWidth - innerWidth }));
    await page.screenshot({ path: out + '/' + name + '.png', fullPage: true, clip: { x: 0, y: 0, width: w, height: Math.min(m.h, 3400) } });
    console.log(name, m.h, m.over, page.errors.join('｜')); await context.close();
}
await browser.close(); await site.close();
