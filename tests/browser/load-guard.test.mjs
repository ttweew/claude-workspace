// 網頁有一個檔案沒下載到（12/27，瀏覽器端到端）：js/ui/load-guard.js 自己重新整理一次；還是不行就說出來、給一顆按鈕
//   為什麼：首頁有 160 個檔案，少一個程式檔，瀏覽器就一個程式都不跑，畫面看起來和平常一樣，按什麼都沒反應。12/27 晚上正式網站的檢查遇到一次（GitHub 回 503）
// 打開過網站的手機（sw.js）：GitHub 忙線時用存在手機裡的同一版；整個網站都忙線，也打得開
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, serve, open, violations, ROOT } from './harness.mjs';
import { checkPage } from '../live/site.mjs';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});
test.beforeEach(() => {
    site.busy = null;
    site.asked.clear();
});

// 首頁打開的前 visits 次，這幾個檔案都下載不到（連線斷掉時瀏覽器自己會偷偷再要一次，所以不能只算次數）；how：'busy' GitHub 回 503、'cut' 連線斷掉
function trouble(files, visits = 1, how = 'busy') {
    site.busy = path => (files.includes(path.slice(1)) && site.asked.get('/index.html') <= visits ? how : null);
}
const phone = { width: 390, height: 844, mobile: true };
const ready = page => page.waitForFunction(() => /已就緒/.test(document.getElementById('poseStatus')?.textContent), null, { timeout: 20000 });
const box = page => page.locator('#loadTrouble');

for (const [name, file, how] of [['一個程式檔，GitHub 忙線', 'js/analysis/view.js', 'busy'], ['一個程式檔，連線斷掉', 'js/analysis/view.js', 'cut'], ['樣式檔', 'css/style.css', 'busy']]) {
    test('少了' + name + '：自己重新整理一次就好了，不用人按', async () => {
        const { context, page } = await open(browser, [], phone);
        trouble([file], 1, how);
        await page.goto(site.base + 'index.html?workout=squat');
        await ready(page);
        assert.equal(site.asked.get('/index.html'), 2, '只重新整理一次');
        assert.equal(await box(page).count(), 0, '好了就不用說');
        assert.ok(await page.evaluate(() => [...document.styleSheets].filter(s => s.href).every(s => s.cssRules.length > 0)), '樣式都在');
        assert.match(page.url(), /\?workout=squat$/, '網址不變');
        assert.equal(await page.evaluate(() => sessionStorage.getItem('loadRetried')), null, '下一次再遇到，又可以自己重新整理一次');
        await context.close();
    });
}

test('一直沒下載到：只重新整理一次，然後說出來；修好以後按「再試一次」就能用', async () => {
    const { context, page } = await open(browser, [], phone);
    trouble(['js/analysis/view.js'], 99);
    await page.goto(site.base + 'index.html');
    await box(page).waitFor({ timeout: 20000 });
    assert.match(await box(page).innerText(), /網頁少了一個檔案/);
    assert.equal(await box(page).getAttribute('role'), 'alert');
    await page.waitForTimeout(3000);
    assert.equal(site.asked.get('/index.html'), 2, '不會一直重新整理');
    const button = box(page).getByRole('button', { name: '再試一次' }), size = await button.boundingBox();
    assert.ok(size.height >= 44 && size.width >= 44, JSON.stringify(size));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '沒有左右捲動');
    assert.deepEqual(await violations(page, '#loadTrouble'), []);
    // 還沒好：再說一次，一樣不會一直重新整理
    await button.click();
    await page.waitForFunction(() => !document.getElementById('loadTrouble'), null, { timeout: 20000 });
    await box(page).waitFor({ timeout: 20000 });
    assert.equal(site.asked.get('/index.html'), 3);
    // 好了
    site.busy = null;
    await button.click();
    await ready(page);
    assert.equal(await box(page).count(), 0);
    await context.close();
});

test('樣式檔一直沒下載到：說明自己帶著樣式，看得清楚、按得到', async () => {
    const { context, page } = await open(browser, [], phone);
    trouble(['css/style.css', 'css/home.css', 'css/score.css'], 99);
    await page.goto(site.base + 'index.html');
    await box(page).waitFor({ timeout: 20000 });
    assert.deepEqual(await violations(page, '#loadTrouble'), []);
    const place = await box(page).evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, onTop: el.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)) }; });
    assert.ok(place.onTop && place.left >= 0 && place.right <= 390 && place.bottom <= 844, JSON.stringify(place));
    await context.close();
});

test('瀏覽器不讓網站記東西（存不進 sessionStorage）：不自己重新整理，直接說', async () => {
    const { context, page } = await open(browser, [], phone);
    await context.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('SecurityError'); } }));
    trouble(['js/analysis/view.js'], 99);
    await page.goto(site.base + 'index.html');
    await box(page).waitFor({ timeout: 20000 });
    assert.equal(site.asked.get('/index.html'), 1);
    await context.close();
});

test('別的網站的程式沒下載到、載入完才加進來的：不關這一頁的事，不重新整理', async () => {
    const { context, page } = await open(browser, [], phone);
    await page.goto(site.base + 'index.html');
    await ready(page);
    await page.evaluate(() => {
        for (const src of ['https://www.google.com/recaptcha/enterprise.js', 'js/not-here.js']) document.head.append(Object.assign(document.createElement('script'), { src }));
    });
    await page.waitForTimeout(1500);
    assert.equal(site.asked.get('/index.html'), 1);
    assert.equal(await box(page).count(), 0);
    await context.close();
});

// ---------- 打開過網站的手機（sw.js） ----------

const PAGES = readdirSync(ROOT).filter(f => f.endsWith('.html') && f !== '404.html');
const controlled = page => page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 });
// 這一頁要的每個檔案都存好了（和 offline.test.mjs 一樣）
const stored = page => page.waitForFunction(async () => {
    const plain = u => { const x = new URL(u, location.href); return x.origin + x.pathname; };
    const have = new Set((await (await caches.open('site-files-v1')).keys()).map(r => plain(r.url)));
    const need = [location.href, ...performance.getEntriesByType('resource').map(e => e.name)].map(plain)
        .filter(u => u.startsWith(location.origin) && !u.includes('/models/') && !u.endsWith('/sw.js'));
    return need.every(u => have.has(u));
}, null, { timeout: 15000 });
const options = page => page.evaluate(() => document.querySelectorAll('option').length);

// 網站的複本，照 deploy.yml 把每個檔案的網址加上版本號
async function deployed(v) {
    const dir = await mkdtemp(join(tmpdir(), 'guard-'));
    await cp(ROOT, dir, { recursive: true, filter: src => !/[\\/](\.git|node_modules|models|docs|tests)$/.test(src) });
    const stamp = async v => {
        for (const f of readdirSync(ROOT, { recursive: true }).filter(f => /^(js[\\/].*\.js|[^\\/]+\.html)$/.test(f))) {
            const text = readFileSync(join(ROOT, f), 'utf8');
            await writeFile(join(dir, f), text.replace(/(from '\.{1,2}\/[\w/.-]*\.js)'/g, `$1?v=${v}'`).replace(/(href="css\/[\w-]*\.css|src="js\/[\w/-]*\.js)"/g, `$1?v=${v}"`));
        }
    };
    await stamp(v);
    return { dir, stamp };
}

test('打開過網站，之後 GitHub 整個忙線（每個檔案都 503）：每一頁都打得開，和平常一樣', async () => {
    const { dir } = await deployed('aaaa1111'), copy = await serve(dir);
    const { context, page } = await open(browser, [], { ...phone, offline: true });
    try {
        await page.goto(copy.base + 'help.html');
        await controlled(page);
        const before = {};
        for (const name of PAGES) {
            await page.goto(copy.base + name);
            await stored(page);
            before[name] = await options(page);
        }
        copy.busy = () => 'busy';
        for (const name of PAGES) {
            await page.goto(copy.base + name);
            await page.waitForFunction(n => document.querySelectorAll('option').length >= n, before[name], { timeout: 10000 });
            assert.equal(await page.locator('#loadTrouble').count(), 0, name);
            assert.ok(await page.evaluate(() => [...document.styleSheets].filter(s => s.href).every(s => s.cssRules.length > 0)), name + ' 樣式都在');
        }
    } finally {
        await context.close();
        await copy.close();
        await rm(dir, { recursive: true, force: true });
    }
});

test('打開過網站，之後更新了，有一個檔案忙線：不會拿舊版的來湊，隔一下再要一次', async () => {
    const { dir, stamp } = await deployed('aaaa1111'), copy = await serve(dir);
    const { context, page } = await open(browser, [], { ...phone, offline: true });
    try {
        await page.goto(copy.base + 'protractor.html');
        await controlled(page);
        await page.goto(copy.base + 'protractor.html');
        await stored(page);
        await stamp('bbbb2222');
        copy.asked.clear();
        let left = 2;
        copy.busy = path => (path === '/js/analysis/view.js' && left-- > 0 ? 'busy' : null);
        await page.goto(copy.base + 'protractor.html');
        await stored(page);
        assert.equal(copy.asked.get('/js/analysis/view.js'), 3, '忙線兩次，第三次拿到');
        assert.equal(copy.asked.get('/protractor.html'), 1, '不用重新整理');
        const v = await page.evaluate(async () => (await caches.match(new URL('js/analysis/view.js', location.href).href)).headers.get('x-site-version'));
        assert.equal(v, 'bbbb2222');
        // 同一版的存好了：再忙線就直接用，不用等
        copy.asked.clear();
        copy.busy = path => (path === '/js/analysis/view.js' ? 'busy' : null);
        await page.goto(copy.base + 'protractor.html');
        await page.waitForLoadState('load');
        assert.equal(copy.asked.get('/js/analysis/view.js'), 1);
        assert.equal(await page.locator('#loadTrouble').count(), 0);
    } finally {
        await context.close();
        await copy.close();
        await rm(dir, { recursive: true, force: true });
    }
});

test('每一頁都有，而且放在樣式、程式之前（後面的檔案出事它才知道）', () => {
    for (const f of PAGES) {
        const html = readFileSync(join(ROOT, f), 'utf8'), at = html.indexOf('<script src="js/ui/load-guard.js"></script>');
        assert.ok(at > 0, f + ' 沒有');
        assert.ok(at < html.indexOf('<link rel="stylesheet"'), f + ' 要在樣式之前');
        assert.equal(html.indexOf('<script'), at, f + ' 要是第一個程式');
    }
});

// ---------- 每天早上的檢查（tests/live/site.mjs） ----------

test('每天早上的檢查：GitHub 忙線一下不算網站壞了，一直忙線、少了檔案才算', async () => {
    const page = { site: site.base, wait: 10 }, file = 'js/analysis/view.js';
    let left = 0, how = 'busy';
    site.busy = path => (path === '/' + file && left-- > 0 ? how : null);
    left = 1;
    let r = await checkPage(browser, 'protractor.html', page);
    assert.deepEqual([r.bad.length, r.busy.length], [0, 1], JSON.stringify(r));
    left = 99;
    r = await checkPage(browser, 'protractor.html', page);
    assert.equal(r.busy.length, 3);
    assert.match(r.bad.join(), /503/);
    // 網站上沒有這個檔案：不是忙線，第一次就說
    site.busy = null;
    r = await checkPage(browser, 'no-such-page.html', page);
    assert.equal(r.busy.length, 0);
    assert.match(r.bad.join(), /404/);
});
