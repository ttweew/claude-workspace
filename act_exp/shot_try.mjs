// 首頁（AI 全自動開著）、使用說明的「先自己試」：node shot_try.mjs <專案> <輸出前面>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT] = process.argv, H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href); process.chdir(W);
const site = await H.serve(), browser = await H.launch();
for (const w of [320, 390, 1280]) {
    const { page, context } = await H.open(browser, [], { width: w, height: w < 500 ? 844 : 800, mobile: w < 500 });
    await context.addInitScript(() => { try { localStorage.setItem('aiAuto', '1'); } catch (e) {} });
    await page.goto(site.base + 'index.html'); await page.waitForTimeout(1800); await page.screenshot({ path: OUT + 'home' + w + '.png' });
    await page.goto(site.base + 'help.html'); await page.waitForTimeout(500);
    await page.click('#tryCard input >> nth=0');
    await page.locator('#testday').scrollIntoViewIfNeeded(); await page.locator('#tryCard').screenshot({ path: OUT + 'try' + w + '.png' });
    console.log(w, await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.getElementById('tryProgress').textContent, document.getElementById('taskProgress').textContent, localStorage.getItem('tryTasks')]), await H.violations(page, '#tryCard'), page.errors);
    await context.close();
}
await browser.close(); await site.close();
