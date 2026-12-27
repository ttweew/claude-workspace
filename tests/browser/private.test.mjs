// 私密瀏覽（12/28，js/platform/private.js，瀏覽器端到端）：分頁一關，錄製檔就全部不見。實測模式打開時，首頁上面直接說
//   Safari 核心：Playwright 開的一定是私密瀏覽，是真的判斷（harness 平常擋掉，這裡設 __private 打開）
//   Chromium：網站看不出來（Chrome 故意不讓網站知道），這裡把回答換成「是」，只考畫面
import test from 'node:test';
import assert from 'node:assert/strict';
import { BROWSER, launch, serve, open, settings, violations } from './harness.mjs';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});
const ready = page => page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
const shown = page => page.isVisible('#testOnNote b');

test('私密瀏覽：打開實測模式就說；關掉就收起來；重新整理還是會說', async () => {
    const { context, page } = await open(browser, [], { width: 320, height: 640, mobile: true });
    await context.addInitScript(() => { window.__private = true; });
    if (BROWSER === 'chromium') await context.route('**/js/platform/private.js*', route => route.fulfill({ contentType: 'text/javascript', body: 'export const isPrivate = async () => true;' }));
    await page.goto(site.base + 'index.html');
    await ready(page);
    await page.waitForTimeout(500);
    assert.equal(await shown(page), false, '沒有開實測模式：不說');
    await settings(page, () => page.click('#testToggle'));
    await page.waitForSelector('#testOnNote b', { state: 'visible', timeout: 5000 });
    assert.match(await page.innerText('#testOnNote'), /^實測模式開著 · 受測者 A\s+現在是私密瀏覽：分頁一關，錄好的就全部不見/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(await violations(page), []);
    await page.reload();
    await ready(page);
    await page.waitForSelector('#testOnNote b', { state: 'visible', timeout: 5000 });
    await settings(page, () => page.click('#testToggle'));
    assert.equal(await shown(page), false);
    // 問的時候借用的小資料庫，問完就刪掉
    assert.equal(await page.evaluate(async () => (await indexedDB.databases()).some(d => d.name === 'private-check')), false);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('一般的分頁：不會亂說；沒有開實測模式就連問都不問', async () => {
    const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
    await context.addInitScript(() => {
        window.__asked = 0;
        const open = IDBFactory.prototype.open;
        IDBFactory.prototype.open = function (name, ...more) { if (name === 'private-check') window.__asked++; return open.call(this, name, ...more); };
    });
    await page.goto(site.base + 'index.html');
    await ready(page);
    assert.equal(await page.evaluate(() => window.__asked), 0);
    await settings(page, () => page.click('#testToggle'));
    await page.waitForFunction(() => window.__asked === 1, null, { timeout: 5000 });
    await page.waitForTimeout(800);
    assert.equal(await shown(page), false);
    // 換人、換考法：不用再問一次
    await settings(page, async () => { await page.fill('#testSubject', 'c'); await page.selectOption('#testExam', 'trial'); });
    assert.equal(await page.evaluate(() => window.__asked), 1);
    assert.deepEqual(page.errors, []);
    await context.close();
});
