// 運動中的畫面（12/22 第二輪打磨 2，瀏覽器端到端，假的 MediaPipe）：
//   深度計：往下蹲圈跟著填滿、到位變綠、下面寫還差多少；和每一下的提示說同一件事；數到一下數字彈一下（減少動態效果時不彈）
//   版面：直拿、橫拿、小手機、平板、筆電，次數、角度、工具列、「示範」按鈕都在畫面裡、不互相蓋住；影像不會被次數蓋到腳
//   工具列：手機直拿時編號、數據、全螢幕收在「更多」；鏡頭畫面上每一種面板打開，按得到的東西都有 44×44
//   骨架：做對時沒有紅色，做錯的部位才是紅的
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, violations, tool } from './harness.mjs';
import { P } from '../../js/skeleton/landmarks.js';

const stand = frames => ({ id: 'squat', depth: 0, frames });
const PHONE = { width: 390, height: 844, mobile: true };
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
async function start(page, id = 'squat') {
    await page.goto(site.base + 'index.html?workout=' + id);
    await ready(page);
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden && !document.getElementById('hud').hidden, null, { timeout: 10000 });
}
const counted = (page, n) => page.waitForFunction(t => document.getElementById('hudReps').textContent === t, String(n), { timeout: 60000 });
// 每一格看一次深度計，變了才記 [次數, 填多少, 顏色, 字]
const WATCH = () => {
    window.__gauge = [];
    const box = document.getElementById('hudRepsBox');
    const tick = () => {
        const now = [document.getElementById('hudReps').textContent, Number(box.style.getPropertyValue('--fill')), box.dataset.tone || '', document.getElementById('hudDepth').textContent];
        const last = window.__gauge[window.__gauge.length - 1];
        if (!last || last.join() !== now.join()) window.__gauge.push(now);
        requestAnimationFrame(tick);
    };
    tick();
};

test('深度計：圈跟著往下蹲填滿、到位變綠、寫還差多少，和每一下的提示說同一件事；次數放大在正中間；axe-core', async () => {
    // 2 下到位、1 下太淺（只蹲一半多一點）
    const half = [{ id: 'squat', depth: i => i / 30 * 0.55, frames: 31 }, { id: 'squat', depth: 0.55, frames: 12 }, { id: 'squat', depth: i => 0.55 - i / 30 * 0.55, frames: 31 }, stand(30)];
    const { context, page } = await open(browser, script([stand(60), ...rep('squat', { hold: 12 }), ...rep('squat', { hold: 12 }), ...half, stand(200)]), PHONE);
    await start(page);
    await page.evaluate(WATCH);
    await counted(page, 3);
    await page.waitForTimeout(300);
    const { gauge, toasts, box } = await page.evaluate(() => {
        const r = document.getElementById('hudRepsBox').getBoundingClientRect(), v = document.getElementById('video'), side = document.querySelector('.hud-side').getBoundingClientRect();
        const h = Math.min(v.offsetWidth / v.videoWidth, v.offsetHeight / v.videoHeight) * v.videoHeight;
        return { gauge: window.__gauge, toasts: window.__toasts,
            box: { width: r.width, center: r.left + r.width / 2, top: Math.min(r.top, side.top), font: parseFloat(getComputedStyle(document.getElementById('hudReps')).fontSize), videoBottom: v.offsetTop + (v.offsetHeight + h) / 2 } };
    });
    const during = n => gauge.filter(g => g[0] === String(n));
    for (const n of [0, 1]) {
        assert.ok(during(n).some(g => g[1] === 1 && g[2] === 'good'), '第 ' + (n + 1) + ' 下圈滿、綠色');
        const w = during(n).map(g => g[3]);
        assert.ok(w.indexOf('到位') > w.findIndex(x => x.startsWith('再低 ')) && w.lastIndexOf('站直') > w.indexOf('到位'), w.join('／'));
        assert.match(toasts[n].text, /蹲到位/);
    }
    assert.ok(during(2).every(g => g[1] < 1 && g[2] !== 'good' && g[3] !== '到位'), '太淺的那一下圈沒有滿：' + JSON.stringify(during(2)));
    assert.match(toasts[2].text, /太淺|再低一點/);
    assert.deepEqual(gauge[gauge.length - 1].slice(1), [0, '', '往下蹲']);
    // 次數：手機上以前 40 像素，現在 60 以上，圈在正中間；影像在圈的上面，不會蓋到腳
    assert.ok(box.font >= 60 && box.width >= 150 && Math.abs(box.center - 195) <= 1, JSON.stringify(box));
    assert.ok(box.videoBottom <= box.top, '影像底 ' + box.videoBottom + '、次數頂 ' + box.top);
    assert.deepEqual(await violations(page, '#stage'), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('數到一下：數字彈一下、整圈閃這一下的顏色；系統設定「減少動態效果」時不動', async () => {
    const FR = script([stand(60), ...rep('squat', { hold: 8 }), stand(200)]);
    const run = async calm => {
        const { context, page } = await open(browser, FR, PHONE);
        if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
        await start(page);
        await counted(page, 1);
        const n = await page.evaluate(() => [document.getElementById('hudReps').getAnimations().length, document.querySelector('.gauge-flash').getAnimations().length, document.querySelector('.gauge-flash').dataset.depth || '']);
        assert.deepEqual(page.errors, []);
        await context.close();
        return n;
    };
    const [moving, calm] = await Promise.all([run(false), run(true)]);
    assert.deepEqual(moving, [1, 1, 'good']);
    assert.deepEqual(calm.slice(0, 2), [0, 0]);
});

test('版面：八種螢幕大小，次數、角度、工具列、「示範」都在畫面裡、不互相蓋住', async () => {
    const { context, page } = await open(browser, script([stand(900)]), PHONE);
    await start(page);
    await page.waitForFunction(() => /°/.test(document.querySelector('.metric-value').textContent), null, { timeout: 10000 });
    for (const [w, h] of [[320, 568], [360, 640], [390, 664], [390, 844], [768, 1024], [568, 320], [740, 360], [844, 390], [1024, 768], [1280, 600], [1366, 768], [1920, 1080]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(150);
        const boxes = await page.evaluate(() => {
            const out = {};
            const add = (name, el) => { const r = el.getBoundingClientRect(); if (r.width && r.height) out[name] = [r.left, r.top, r.right, r.bottom].map(x => Math.round(x)); };
            document.querySelectorAll('#hud .metric').forEach((el, i) => add(el.id || 'metric' + i, el));
            document.querySelectorAll('#toolbar button').forEach(el => add(el.id, el));
            add('demoBtn', document.getElementById('demoBtn'));
            return out;
        });
        const list = Object.entries(boxes), size = w + '×' + h + ' ';
        assert.ok(boxes.hudRepsBox && list.length >= 9, size + JSON.stringify(boxes));
        for (const [name, b] of list) assert.ok(b[0] >= 0 && b[1] >= 0 && b[2] <= w && b[3] <= h, size + name + ' 超出畫面 ' + b);
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
            const [m, a] = list[i], [n, b] = list[j];
            assert.ok(!(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]), size + m + ' 蓋到 ' + n + '：' + a + ' / ' + b);
        }
        // 角度的數字放得進格子
        const wide = await page.evaluate(() => [...document.querySelectorAll('#hud .metric')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent));
        assert.deepEqual(wide, [], size + '數字超出格子');
    }
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('工具列的「更多」：手機直拿時收著，打開焦點在第一個，Esc、點旁邊、選了都會收起來；電腦直接排在工具列', async () => {
    const { context, page } = await open(browser, script([stand(900)]), PHONE);
    await start(page);
    const isOpen = () => page.evaluate(() => [document.getElementById('moreBtn').getAttribute('aria-expanded'), document.getElementById('labelBtn').getBoundingClientRect().width > 0]);
    assert.deepEqual(await isOpen(), ['false', false]);
    await page.click('#moreBtn');
    assert.deepEqual(await isOpen(), ['true', true]);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'labelBtn');
    assert.deepEqual(await violations(page, '#toolbar'), []);
    await page.keyboard.press('Escape');
    assert.deepEqual(await isOpen(), ['false', false]);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'moreBtn');
    await page.click('#moreBtn');
    await page.mouse.click(195, 420);
    assert.deepEqual(await isOpen(), ['false', false], '點旁邊');
    await tool(page, '#dataBtn');
    assert.deepEqual(await isOpen(), ['false', false], '選了就收起來');
    assert.equal(await page.isVisible('#dataPanel'), true);
    // 錄製中：「數據 ●」收在選單裡看不到，紅點在「更多」上
    await page.click('#recordBtn');
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('moreBtn'), '::after').content), '""');
    await page.click('#recordBtn');
    await tool(page, '#dataBtn');
    await page.setViewportSize({ width: 1366, height: 768 });
    assert.deepEqual(await page.evaluate(() => ['labelBtn', 'dataBtn', 'fullscreenBtn', 'moreBtn'].map(id => document.getElementById(id).getBoundingClientRect().width > 0)), [true, true, true, false]);
    assert.deepEqual(page.errors, []);
    await context.close();
});

// 鏡頭畫面上看得到、按得到的東西，比 44×44 小的（::after 往外加大的範圍也算；句子裡的連結不算）
const SMALL = () => {
    const out = [];
    for (const el of document.querySelectorAll('#stage button, #stage select, #stage input, #stage summary')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        const after = getComputedStyle(el, '::after'), grow = after.content !== 'none' && after.position === 'absolute' ? Math.max(0, -parseFloat(after.top) || 0) : 0;
        let w = r.width, h = r.height + 2 * grow;
        const label = el.matches('input') && el.closest('label');
        if (label) { const q = label.getBoundingClientRect(); w = Math.max(w, q.width); h = Math.max(h, q.height); }
        if (Math.min(w, h) < 43.5) out.push((el.id || el.className || el.tagName) + ' ' + Math.round(w) + '×' + Math.round(h));
    }
    return out;
};
test('鏡頭畫面上每一種面板打開，按得到的東西都有 44×44（手機直拿、橫拿、電腦）', async () => {
    const { context, page } = await open(browser, script([stand(1800)]), PHONE);
    await start(page);
    await page.waitForFunction(() => !document.getElementById('perfBtn').hidden, null, { timeout: 10000 });
    const panels = {
        一開始: async () => {},
        運算標籤: () => page.click('#perfBtn'),
        示範: () => page.click('#demoBtn'),
        錄影控制列: () => page.click('#recModeBtn'),
        數據面板: () => tool(page, '#dataBtn'),
        測AI速度: () => page.click('#speedBtn'),
        速度建議: () => page.evaluate(() => { document.getElementById('advice').hidden = false; document.getElementById('adviceYes').textContent = '試試看'; }),
        錄製檔清單: () => page.evaluate(() => { document.getElementById('galleryPanel').hidden = false; })
    };
    for (const [w, h] of [[390, 844], [844, 390], [1366, 768]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const [name, act] of Object.entries(panels)) {
            await act();
            await page.waitForTimeout(60);
            assert.deepEqual(await page.evaluate(SMALL), [], w + '×' + h + ' ' + name);
        }
        // 收回原樣，換下一個大小
        await page.evaluate(() => { document.getElementById('advice').hidden = true; document.getElementById('galleryPanel').hidden = true; });
        await page.click('#speedClose');
        await page.click('#recModeBtn');
        await page.click('#demoClose');
        await page.click('#perfBtn');
    }
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('骨架：做對時一點紅色都沒有，上身太前傾時那一段變成粗紅線', async () => {
    // 上半身（肩膀以上、手）繞著髖部往前轉 28 度
    const lean = lm => {
        const hx = (lm[P.LEFT_HIP].x + lm[P.RIGHT_HIP].x) / 2 * 640, hy = (lm[P.LEFT_HIP].y + lm[P.RIGHT_HIP].y) / 2 * 480;
        const r = Math.sign(lm[P.LEFT_FOOT_INDEX].x - lm[P.LEFT_HEEL].x) * 28 * Math.PI / 180;
        return lm.map((p, k) => {
            if (k > P.RIGHT_THUMB) return p;
            const dx = p.x * 640 - hx, dy = p.y * 480 - hy;
            return { ...p, x: (hx + dx * Math.cos(r) - dy * Math.sin(r)) / 640, y: (hy + dx * Math.sin(r) + dy * Math.cos(r)) / 480 };
        });
    };
    const bad = rep('squat', { hold: 60 }).map((x, i) => (i < 3 ? { ...x, edit: lean } : x));
    const { context, page } = await open(browser, script([stand(60), ...rep('squat', { hold: 8 }), ...bad, stand(200)]), PHONE);
    await start(page);
    await page.evaluate(() => {
        window.__red = { ok: 0, wrong: 0, green: 0 };
        const c = document.getElementById('overlay');
        setInterval(() => {
            if (!c.width) return;
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            let red = 0, green = 0;
            for (let i = 0; i < d.length; i += 4) {
                if (d[i + 3] > 200 && d[i] > 200 && d[i + 1] < 90 && d[i + 2] < 90) red++;
                if (d[i + 3] > 200 && d[i + 1] > 180 && d[i] < 90) green++;
            }
            const key = document.getElementById('hudReps').textContent === '0' ? 'ok' : 'wrong';
            window.__red[key] = Math.max(window.__red[key], red);
            window.__red.green = Math.max(window.__red.green, green);
        }, 200);
    });
    await counted(page, 2);
    const seen = await page.evaluate(() => window.__red);
    assert.equal(seen.ok, 0, '做對的那一下');
    assert.ok(seen.wrong > 300, '做錯的那一下紅色像素 ' + seen.wrong);
    assert.ok(seen.green > 100, '關節是綠點 ' + seen.green);
    assert.match((await page.evaluate(() => window.__toasts))[1].text, /上身前傾/);
    assert.deepEqual(page.errors, []);
    await context.close();
});
