// 出狀況時的畫面（12/22 第二輪打磨 6，瀏覽器端到端，假的 MediaPipe）：說發生什麼事、怎麼辦，給一顆可以按的按鈕
//   鏡頭打不開（照手機、電腦、LINE 各寫各的步驟）、做到一半鏡頭斷掉、一下都沒數到、AI 載不起來
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, violations } from './harness.mjs';
import { SQUAT_CONFIG } from '../../js/analysis/squat.js';

const PHONE = { width: 390, height: 844, mobile: true };
const stand = (frames, yaw = 0) => ({ id: 'squat', depth: 0, frames, yaw });
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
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
const notice = page => page.evaluate(() => ({ open: document.getElementById('notice').open, title: document.getElementById('noticeTitle').textContent, text: document.getElementById('noticeText').textContent,
    steps: [...document.querySelectorAll('#noticeSteps li')].map(l => l.textContent), main: document.getElementById('noticeMain').hidden ? null : document.getElementById('noticeMain').textContent }));
const shown = page => page.waitForFunction(() => document.getElementById('notice').open, null, { timeout: 20000 });
// 鏡頭先打不開（name 是哪一種錯誤），window.__allow 之後才給；ua：假裝是哪一種手機
const blocked = ({ name, ua }) => {
    if (ua) Object.defineProperty(navigator, 'userAgent', { get: () => ua });
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    MediaDevices.prototype.getUserMedia = async (...a) => {
        window.__asked = (window.__asked || 0) + 1;
        if (!window.__allow) throw Object.assign(new Error('x'), { name });
        return real(...a);
    };
};

test('鏡頭打不開：跳出來說怎麼辦，步驟照系統寫；改好之後按「再試一次」就開；axe-core', async () => {
    const { context, page } = await open(browser, script([stand(400)]), PHONE);
    await page.addInitScript(blocked, { name: 'NotAllowedError', ua: IPHONE });
    await page.goto(site.base + 'index.html?workout=squat');
    await ready(page);
    await page.click('#startBtn');
    await shown(page);
    const n = await notice(page);
    assert.deepEqual([n.title, n.steps[1], n.main], ['沒有允許使用相機', '「相機」改成「允許」', '再試一次']);
    assert.match(n.steps[0], /網站設定/);
    assert.match(await page.textContent('#status'), /相機權限被拒絕/, '小字照舊留著');
    assert.deepEqual(await violations(page, '#notice'), []);
    // 「上一頁」只收小視窗，不離開網站
    await page.goBack();
    await page.waitForFunction(() => !document.getElementById('notice').open);
    assert.match(page.url(), /index\.html/);
    await page.click('#startBtn');
    await shown(page);
    await page.evaluate(() => { window.__allow = true; });
    await page.click('#noticeMain');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => window.__asked), 3);
    assert.equal((await notice(page)).open, false);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('其他打不開的原因：被別的程式用走、找不到鏡頭、LINE 裡面（複製網址到 Chrome、Safari 開）', async () => {
    await Promise.all([['NotReadableError', null, '鏡頭被別的程式用走了', '再試一次'], ['NotFoundError', null, '找不到鏡頭', '再試一次'], ['NotAllowedError', IPHONE + ' Line/14.5.0', '在這個 App 裡面開不了相機', '複製網址']].map(async ([name, ua, title, main]) => {
        const { context, page } = await open(browser, script([stand(400)]), PHONE);
        await page.addInitScript(blocked, { name, ua });
        await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } }));
        await page.goto(site.base + 'index.html?workout=squat');
        await ready(page);
        await page.click('#startBtn');
        await shown(page);
        const n = await notice(page);
        assert.deepEqual([n.title, n.main], [title, main]);
        assert.ok(n.steps.length >= 2);
        if (main === '複製網址') {
            await page.click('#noticeMain');
            await page.waitForFunction(() => /已複製網址/.test(document.getElementById('status').textContent));
            assert.match(await page.evaluate(() => window.__copied), /index\.html/);
        }
        await context.close();
    }));
});

test('一下都沒數到：說出為什麼（沒有人、蹲不夠低寫最低幾度）；馬上就關的不說；再試一次', async () => {
    // 膝蓋只彎一點點：最低約 145°，連「太淺，沒有算」都算不上（140° 以下才說，另外考在 not-counted.test.mjs）
    //   12/27 以前是 139°，剛好在那條線上：電腦快一點慢一點，平滑過的角度差 1°，寫的字就不一樣
    const half = Array.from({ length: 12 }, () => [{ id: 'squat', depth: i => i / 20 * 0.22, frames: 21 }, { id: 'squat', depth: i => 0.22 - i / 20 * 0.22, frames: 21 }]).flat();
    await Promise.all([[script([]), 9500, '沒有看到人'], [script([stand(30), ...half, stand(900)]), 9500, '還不夠低，沒有算進去'], [script([]), 2500, null]].map(async ([frames, ms, title]) => {
        const { context, page } = await open(browser, frames, PHONE);
        await page.goto(site.base + 'index.html?workout=squat');
        await ready(page);
        await page.click('#startBtn');
        await page.waitForFunction(() => !document.getElementById('stage').hidden);
        await page.waitForTimeout(ms);
        await page.click('#stopBtn');
        const n = await notice(page);
        assert.deepEqual([n.open, n.open ? n.title : null], [title !== null, title]);
        if (title && title.startsWith('還不夠低')) assert.match(n.text, new RegExp('^最低到 14\\d°，彎到 ' + SQUAT_CONFIG.down + '° 以下、再伸直才算一下。$'));
        if (title === '沒有看到人') {
            await page.click('#noticeMain');
            await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
        }
        assert.deepEqual(page.errors, []);
        await context.close();
    }));
});

test('做到一半鏡頭斷掉：做完的存起來、打開成績單，寫為什麼停；還沒做就說怎麼辦', async () => {
    await Promise.all([[true, script([stand(45), ...rep('squat', { hold: 12 }), stand(900)])], [false, script([stand(900)])]].map(async ([done, frames]) => {
        const { context, page } = await open(browser, frames, PHONE);
        await page.goto(site.base + 'index.html?workout=squat');
        await ready(page);
        await page.click('#startBtn');
        await page.waitForFunction(n => !document.getElementById('stage').hidden && document.getElementById('hudReps').textContent === n, done ? '1' : '0', { timeout: 30000 });
        await page.evaluate(() => document.getElementById('video').srcObject.getVideoTracks()[0].dispatchEvent(new Event('ended')));
        await page.waitForFunction(() => document.getElementById('stage').hidden);
        const n = await notice(page);
        assert.equal(n.open, !done);
        if (done) {
            assert.equal(await page.isVisible('#resultScreen'), true);
            assert.equal(await page.textContent('#rsStatus'), '鏡頭中斷了，先把做完的存起來');
        } else assert.equal(n.title, '鏡頭中斷了');
        await context.close();
    }));
});

test('AI 載不起來：自動重試都失敗後，首頁有「重新載入 AI」，鏡頭畫面用大字說數不了；網路好了按一下就載入', async () => {
    const { context, page } = await open(browser, script([stand(900)]), PHONE);
    let down = true;
    for (const url of ['https://cdn.jsdelivr.net/**', 'https://unpkg.com/**', 'https://storage.googleapis.com/**']) await context.route(url, r => (down ? r.abort() : r.fallback()));
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForSelector('#modelRetry', { state: 'visible', timeout: 60000 });
    assert.match(await page.textContent('#modelStatus'), /載入失敗/);
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden);
    assert.equal(await page.isVisible('#banner'), true);
    assert.match(await page.textContent('#banner'), /AI 模型載入失敗/);
    await page.click('#stopBtn');
    down = false;
    await page.click('#modelRetry');
    await page.waitForFunction(() => /已就緒/.test(document.getElementById('modelStatus').textContent), null, { timeout: 30000 });
    assert.deepEqual([await page.isVisible('#modelRetry'), await page.evaluate(() => document.getElementById('modelStatus').className)], [false, '']);
    await context.close();
});
