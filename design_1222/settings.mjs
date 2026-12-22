// 設定那一頁的截圖（12/22，打磨 3）：手機、320 寬、電腦；整頁內容（把捲動的部分拉長）
import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const [ROOT, OUT] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const h = await import(pathToFileURL(ROOT + '/tests/browser/harness.mjs').href), site = await h.serve(), browser = await h.launch();
await Promise.all([['p390', 390, 844, true], ['p320', 320, 640, true], ['pc', 1440, 900, false]].map(async ([k, w, ht, mobile]) => {
    const { context, page } = await h.open(browser, [], { width: w, height: ht, mobile }); await page.goto(site.base); await page.waitForTimeout(900);
    await page.click('#navSettings'); await page.waitForTimeout(700); await page.screenshot({ path: OUT + '/' + k + '.png' });
    const tall = await page.evaluate(() => document.querySelector('.st-body').scrollHeight + document.querySelector('.st-bar').offsetHeight);
    await page.setViewportSize({ width: w, height: tall }); await page.waitForTimeout(300); await page.screenshot({ path: OUT + '/' + k + '_full.png' }); console.log(k, tall, page.errors.join(' ')); await context.close(); }));
await browser.close(); await site.close();
