// 其他頁的樣子：node shot_pages.mjs <專案> <輸出前面> <寬> <頁…>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT, w, ...pages] = process.argv, H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href); process.chdir(W);
const site = await H.serve(), browser = await H.launch(), { page, context } = await H.open(browser, [], { width: +w, height: +w < 500 ? 844 : 800, mobile: +w < 500 });
for (const p of pages) { await page.goto(site.base + p); await page.waitForTimeout(900); await page.screenshot({ path: OUT + p.replace(/\W/g, '_') + w + '.png' }); console.log(p, await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.body.scrollHeight])); }
console.log(page.errors); await context.close(); await browser.close(); await site.close();
