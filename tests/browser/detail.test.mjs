// 細節（docs/design-plan.md「第二輪」，12/22）：真的打開每一頁量，手機 390 和電腦 1440 寬
//   按得到的東西夠不夠大（44×44）、有沒有一行只剩一個字、有沒有左右超出、載入時版面會不會跳、按下去有沒有反應、跳過導覽列
// 樣式表裡寫的數字（字級、圓角、動畫時間）在 tests/design.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, violations } from './harness.mjs';

const PAGES = ['index', 'replay', 'help', 'results', 'report', 'compare', 'protractor', 'battle', 'rate'];
const SIZES = [{ width: 390, height: 844, mobile: true }, { width: 1440, height: 900 }];

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 在網頁裡量（整段送進瀏覽器跑）
function measure() {
    const seen = el => {
        const r = el.getBoundingClientRect(), c = getComputedStyle(el);
        return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && !el.closest('[hidden]');
    };
    const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase()) + '「' + (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 16) + '」';
    const small = [];
    for (const el of document.querySelectorAll('button, select, summary, a, input:not([type=hidden]):not([type=file])')) {
        if (!seen(el)) continue;
        // 句子裡的連結不算（WCAG 2.5.8 的例外）：旁邊還有別的字
        if (el.matches('a') && el.parentElement.matches('p, li, td, small, span, dd') && el.parentElement.textContent.trim() !== el.textContent.trim()) continue;
        // 勾選框、開關：按旁邊的字（label）也算，量兩個合起來的大小
        const label = el.matches('input') ? el.closest('label') : null;
        const boxes = [el, label].filter(Boolean).map(x => x.getBoundingClientRect());
        const w = Math.max(...boxes.map(b => b.width)), h = Math.max(...boxes.map(b => b.height));
        if (Math.min(w, h) < 43.5) small.push(name(el) + ' ' + Math.round(w) + '×' + Math.round(h));
    }
    // 一行只剩一個字：每個字量在第幾行，兩行以上時看最後一行
    const lonely = [], blocks = new Set(), walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        let el = walker.currentNode.parentElement;
        if (!walker.currentNode.data.trim() || !el || el.closest('script, style, noscript, svg') || !seen(el)) continue;
        while (getComputedStyle(el).display.startsWith('inline') && el.parentElement) el = el.parentElement;
        blocks.add(el);
    }
    const range = document.createRange();
    for (const b of blocks) {
        if ([...b.children].some(c => !getComputedStyle(c).display.startsWith('inline'))) continue;
        const rows = new Map(), inner = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
        while (inner.nextNode()) {
            const n = inner.currentNode;
            for (let i = 0; i < n.data.length; i++) {
                if (!n.data[i].trim()) continue;
                range.setStart(n, i);
                range.setEnd(n, i + 1);
                const q = range.getBoundingClientRect();
                if (!q.width) continue;
                const row = Math.round((q.top + q.bottom) / 12);
                rows.set(row, (rows.get(row) || '') + n.data[i]);
            }
        }
        const last = rows.size > 1 ? rows.get(Math.max(...rows.keys())) : '';
        if (last && last.replace(/[。，、：；！？）」]/g, '').length <= 1) lonely.push(name(b) + ' 最後一行「' + last + '」');
    }
    return { small, lonely, over: document.documentElement.scrollWidth - innerWidth, jump: Math.round(window.__jump * 1000) / 1000, moved: window.__moved };
}

for (const size of SIZES) {
    test('每一頁 ' + size.width + ' 寬：按鈕夠大、沒有落單的字、不左右超出、載入時不跳', async () => {
        const { context, page } = await open(browser, [], size);
        // 版面往下跳多少（瀏覽器的 CLS：0.1 以下算好）
        await page.addInitScript(() => {
            window.__jump = 0;
            window.__moved = [];   // 是誰跳了、跳的時候 AI 載入到哪（12/23：GitHub 上偶爾 0.039，要看得出原因）
            const name = n => (!n ? '?' : n.nodeType === 3 ? '「' + n.data.trim().slice(0, 10) + '」' : n.id ? '#' + n.id : n.tagName.toLowerCase() + '.' + n.className);
            new PerformanceObserver(list => {
                for (const e of list.getEntries()) if (!e.hadRecentInput) {
                    window.__jump += e.value;
                    if (e.value > 0.005) window.__moved.push(Math.round(e.startTime) + ' 毫秒 ' + e.sources.map(s => name(s.node) + ' ' + Math.round(s.previousRect.y) + '→' + Math.round(s.currentRect.y) + '（高 ' + Math.round(s.previousRect.height) + '→' + Math.round(s.currentRect.height) + '）').join('、')
                        + '，AI：' + (document.getElementById('modelStatus') || {}).textContent);
                }
            }).observe({ type: 'layout-shift', buffered: true });
        });
        const small = {}, over = {}, jump = {}, lonely = [];
        for (const p of PAGES) {
            await page.goto(site.base + (p === 'index' ? '' : p + '.html'));
            await page.waitForTimeout(900);
            const m = await page.evaluate(measure);
            if (m.small.length) small[p] = m.small;
            if (m.over > 0) over[p] = m.over;
            if (m.jump > 0.02) jump[p] = [m.jump, ...m.moved];
            lonely.push(...m.lonely.map(x => p + ' ' + x));
        }
        assert.deepEqual(small, {}, '比手指小的');
        assert.deepEqual(over, {}, '左右超出');
        assert.deepEqual(jump, {}, '載入時版面跳動');
        // 換行每個瀏覽器、每種字型差一點：留 2 處（12/22 改之前：八頁四種寬度共 63 處）
        assert.ok(lonely.length <= 2, lonely.join('\n'));
        assert.deepEqual(page.errors, []);
        await context.close();
    });
}

// 12/25：上面那一項在 GitHub 上有時過、有時不過（390 寬跳 0.04）。載入中的兩句話排不進同一行，寬 375 以下的手機一定變兩行，
//   下面的卡片往下跳 22 像素，載好又跳回來。AI 載得快、那一格沒畫出來，上面就量不到；這裡每換一句話就量一次高度，不靠運氣
test('首頁載入 AI 時，狀態那一行從頭到尾一樣高，下面的卡片不會跳（手機 320、360、390 寬）', async () => {
    for (const width of [320, 360, 390]) {
        const { context, page } = await open(browser, [], { width, height: 844, mobile: true });
        await page.addInitScript(() => {
            window.__lines = [];
            document.addEventListener('DOMContentLoaded', () => {
                const box = document.querySelector('.start-status');
                const note = () => window.__lines.push([box.innerText.replace(/\s+/g, ' ').trim(), Math.round(box.getBoundingClientRect().height)]);
                note();
                new MutationObserver(note).observe(box, { childList: true, subtree: true, characterData: true, attributes: true });
            });
        });
        await page.goto(site.base);
        await page.waitForFunction(() => document.getElementById('modelStatus').textContent.includes('已就緒'), null, { timeout: 30000 });
        const lines = await page.evaluate(() => window.__lines), ready = lines[lines.length - 1];
        assert.ok(lines.some(l => l[0].includes('下載 AI 檔案')), width + ' 寬：有量到下載的階段');
        assert.deepEqual(lines.filter(l => l[1] !== ready[1]), [], width + ' 寬：載好以後高 ' + ready[1]);
        await context.close();
    }
});

test('按下去縮小一點，放開彈回來；系統設定「減少動態效果」也看得出按下去', async () => {
    const { context, page } = await open(browser, [], { width: 1280, height: 900 });
    await page.goto(site.base + 'battle.html');
    const scale = () => page.evaluate(() => getComputedStyle(document.getElementById('openBtn')).scale);
    const box = await page.locator('#openBtn').boundingBox();
    assert.equal(await scale(), 'none');
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.waitForFunction(() => getComputedStyle(document.getElementById('openBtn')).scale === '0.97', null, { timeout: 2000 });
    // 移開再放開：不會真的按下去（不開鏡頭）
    await page.mouse.move(5, 5);
    await page.mouse.up();
    await page.waitForFunction(() => getComputedStyle(document.getElementById('openBtn')).scale === 'none', null, { timeout: 2000 });
    await context.close();
});

test('鍵盤：第一次按 Tab 出現「跳到主要內容」，按 Enter 就到內容，下一個 Tab 是內容裡的第一個按鈕', async () => {
    const { context, page } = await open(browser, [], { width: 1280, height: 900 });
    for (const p of ['', 'help.html', 'battle.html']) {
        await page.goto(site.base + p);
        await page.keyboard.press('Tab');
        const first = await page.evaluate(() => ({ text: document.activeElement.textContent, width: document.activeElement.getBoundingClientRect().width }));
        assert.equal(first.text, '跳到主要內容', p);
        assert.ok(first.width > 100, '輪到它才看得到');
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'content', p);
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.getElementById('content').contains(document.activeElement)), true, p);
    }
    await context.close();
});

test('網址打錯：看到的是網站自己的「找不到這一頁」，樣式、按鈕都在（打錯好幾層也一樣），按「回首頁」回得去', async () => {
    const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
    // GitHub Pages：網站在 /claude-workspace/ 底下，沒有的網址都給 404.html
    await context.route('**/claude-workspace/**', async route => {
        const path = new URL(route.request().url()).pathname.replace('/claude-workspace/', '');
        const r = await context.request.get(site.base + (path || 'index.html'));
        if (r.ok()) return route.fulfill({ response: r });
        return route.fulfill({ status: 404, contentType: 'text/html; charset=utf-8', body: await (await context.request.get(site.base + '404.html')).text() });
    });
    await page.goto(site.base + 'claude-workspace/a/b/nothing.html');
    assert.equal(await page.textContent('h1'), '找不到這一頁');
    const look = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, over: document.documentElement.scrollWidth - innerWidth,
        small: [...document.querySelectorAll('a')].map(a => a.getBoundingClientRect()).filter(r => r.height > 1 && (r.width < 44 || r.height < 44)).length }));
    assert.deepEqual(look, { bg: 'rgb(19, 20, 22)', over: 0, small: 0 });
    assert.deepEqual(await violations(page), []);
    await page.click('.lost-home');
    await page.waitForURL('**/claude-workspace/');
    assert.equal(await page.textContent('h1'), 'AI 智慧運動分析系統');
    await context.close();
});

test('換頁：新的一頁真的有淡入（不是只寫在樣式表裡），沒有留下錯誤', async () => {
    const { context, page } = await open(browser, [], { width: 1440, height: 900 });
    await context.addInitScript(() => addEventListener('pagereveal', event => {
        window.__fade = event.viewTransition ? 'started' : 'none';
        if (event.viewTransition) event.viewTransition.finished.then(() => { window.__fade = 'finished'; }, err => { window.__fade = err.message; });
    }));
    await page.goto(site.base);
    // pagereveal 是比較新的功能（Chrome 123 起）；測試用的瀏覽器有
    assert.equal(await page.evaluate(() => 'onpagereveal' in window), true);
    for (const next of ['help.html', 'replay.html', './']) {
        await page.click('.nav-links a[href="' + next + '"]');
        await page.waitForFunction(() => window.__fade && window.__fade !== 'started', null, { timeout: 10000 });
        assert.equal(await page.evaluate(() => window.__fade), 'finished', next);
    }
    assert.deepEqual(page.errors, []);
    await context.close();
});
