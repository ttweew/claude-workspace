// 沒有網路也打得開（12/26，瀏覽器端到端）：有網路時每一頁打開過，之後斷網，每一頁都還打得開，標題、按鈕、選單都一樣
//   以前只考過首頁和重播分析、只在 Chromium。Safari 核心是真的把本機的網站關掉（harness.mjs 的 cutNetwork）
//   AI 的檔案不在這裡考（要假的 AI，Safari 核心送不進去）：斷網時 AI 照常在 ai-all.test.mjs（Chromium）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { BROWSER, launch, serve, open, cutNetwork, ROOT } from './harness.mjs';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

const PAGES = readdirSync(ROOT).filter(f => f.endsWith('.html') && f !== '404.html');

// 這一頁長什麼樣子：標題、大標、有沒有樣式、幾個按鈕、選單裡有幾個選項（有些是程式填的，程式沒跑就會少）
const look = page => page.evaluate(() => ({
    title: document.title,
    h1: document.querySelector('h1')?.textContent.trim(),
    styled: [...document.styleSheets].filter(s => s.href).map(s => s.cssRules.length > 0),
    buttons: document.querySelectorAll('button').length,
    options: document.querySelectorAll('option').length
}));

// 這一頁要的每個檔案都存好了（存檔在網頁拿到檔案之後才做，要等它）
const stored = page => page.waitForFunction(async () => {
    const plain = u => { const x = new URL(u, location.href); return x.origin + x.pathname; };
    const have = new Set((await (await caches.open('site-files-v1')).keys()).map(r => plain(r.url)));
    const need = [location.href, ...performance.getEntriesByType('resource').map(e => e.name)].map(plain)
        .filter(u => u.startsWith(location.origin) && !u.includes('/models/') && !u.endsWith('/sw.js'));
    return need.every(u => have.has(u));
}, null, { timeout: 15000 });

test('斷網：打開過的每一頁都還打得開，和有網路時一樣', async () => {
    const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true, offline: true });
    await page.goto(site.base + 'help.html');
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 });
    const online = {};
    for (const name of PAGES) {
        await page.goto(site.base + name);
        await stored(page);
        online[name] = await look(page);
        assert.ok(online[name].styled.length && online[name].styled.every(Boolean), name + ' 有樣式');
    }
    await cutNetwork(context, site, true);
    for (const name of PAGES) {
        await page.goto(site.base + name);
        await page.waitForFunction(n => document.querySelectorAll('option').length >= n, online[name].options, { timeout: 10000 });
        assert.deepEqual(await look(page), online[name], name);
    }
    await cutNetwork(context, site, false);
    // Safari 核心在這裡連不到外面（harness.mjs 的 open）：AI 檔案下載不了，瀏覽器會記一筆，不是網站的程式錯誤
    const own = page.errors.filter(e => BROWSER === 'chromium' || !/Load failed|cannot load https|NetworkError/i.test(e));
    assert.deepEqual(own, []);
    await context.close();
});
