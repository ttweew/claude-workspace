// 整頁、第一眼：node shot_full.mjs <專案> <輸出前面> <錄製檔|demo> <寬>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT, FILE, w] = process.argv, H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href); process.chdir(W);
const site = await H.serve(), browser = await H.launch(), { page, context } = await H.open(browser, [], { width: +w, height: +w < 500 ? 844 : 800, mobile: +w < 500 });
await page.goto(site.base + 'replay.html' + (FILE === 'demo' ? '?demo' : '')); if (FILE !== 'demo') await page.setInputFiles('#fileInput', FILE);
await page.waitForFunction(() => /^已讀取/.test(document.getElementById('loadStatus').textContent)); await page.waitForTimeout(1600);
await page.screenshot({ path: OUT + '_first.png' }); console.log(await page.evaluate(() => [scrollY, document.querySelector('#squatCard').getBoundingClientRect().top]));
await page.screenshot({ path: OUT + '_full.png', fullPage: true }); console.log(page.errors); await context.close(); await browser.close(); await site.close();
