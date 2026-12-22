// 實測報表截圖：node shot_report.mjs <專案> <輸出前面> <寬>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT, w] = process.argv; const imp = p => import(pathToFileURL(join(W, p)).href);
const H = await imp('tests/browser/harness.mjs'), { syntheticSubject, syntheticSet } = await imp('tests/synthetic-sets.mjs'); process.chdir(W);
const site = await H.serve(), browser = await H.launch(), { page, context } = await H.open(browser, [], { width: +w, height: +w < 500 ? 844 : 800, mobile: +w < 500 });
await page.goto(site.base + 'report.html');
const files = [...syntheticSubject('A'), ...syntheticSubject('B', ['squat']), syntheticSet('B', 'squat', 'good', 2)];
await page.setInputFiles('#fileInput', files.map(f => ({ name: f.name, mimeType: 'application/json', buffer: Buffer.from(f.text) })));
await page.waitForFunction(() => /^(已分析|沒有可以分析)/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 }); await page.waitForTimeout(800);
await page.screenshot({ path: OUT + '_first.png' }); await page.locator('section[aria-labelledby=sumTitle]').screenshot({ path: OUT + '_sum.png' }); await page.screenshot({ path: OUT + '_full.png', fullPage: true });
console.log(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth, innerWidth, document.querySelector('#result').getBoundingClientRect().top]), page.errors);
await context.close(); await browser.close(); await site.close();
