// 打開一層之後多久重新整理會出事：立刻／等瀏覽紀錄放好／隔 30、100 毫秒（各 6 次）；node reload_race.mjs <專案資料夾>
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const root = process.argv[2]; process.env.SITE_ROOT = root;
const h = await import(pathToFileURL(join(root, 'tests/browser/harness.mjs')).href);
const site = await h.serve(), browser = await h.launch();
const WAYS = { '立刻重新整理': async () => {}, '等瀏覽紀錄放好': p => p.waitForFunction(() => history.state && history.state.layer === 1), '隔 30 毫秒': p => p.waitForTimeout(30), '隔 100 毫秒': p => p.waitForTimeout(100) };
await Promise.all(Object.entries(WAYS).map(async ([name, wait]) => {
    let left = 0; const where = [];
    for (let i = 0; i < 6; i++) {
        const { page, context } = await h.open(browser, []);
        await page.goto(site.base); await page.waitForTimeout(250);
        await page.click('#navSettings'); await page.waitForFunction(() => history.state && history.state.layer === 1);
        await page.keyboard.press('Escape'); await page.click('#navSettings');
        await wait(page);
        await page.reload(); await page.waitForTimeout(500);
        if (page.url() !== site.base) { left++; where.push(page.url()); }
        await context.close();
    }
    console.log(name, '離開網站', left + '／6', where[0] || '');
}));
await browser.close(); await site.close();
