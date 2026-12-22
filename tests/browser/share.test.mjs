// 分享成績（12/22 第二輪打磨 5，瀏覽器端到端，假的 MediaPipe）：按「分享」先看到成績圖卡
//   手機：傳送圖片（系統分享選單，只有一張 PNG）；電腦：複製圖片；都可以存檔
//   Esc、上一頁、點旁邊只收起這個小視窗，成績單還在；各種螢幕都看得到整張圖和按鈕
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, workout, violations } from './harness.mjs';

const stand = frames => ({ id: 'squat', depth: 0, frames });
const SETS = script([stand(60), ...rep('squat', { hold: 12 }), ...rep('squat', { hold: 12 }), stand(400)]);
let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});
const PHONE = { width: 390, height: 844, mobile: true };
const IPHONE = () => {
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
    window.__shared = [];
    navigator.canShare = d => !!d.files;
    navigator.share = async d => { window.__shared.push({ keys: Object.keys(d), files: (d.files || []).map(f => [f.name, f.type, f.size > 10000]) }); };
};
async function finish(page) {
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '2');
    await page.waitForSelector('#shareBtn', { state: 'visible' });
}
const drawn = page => page.waitForFunction(() => { const i = document.getElementById('shareImage'); return i.complete && i.naturalWidth === 1080 && i.naturalHeight === 1350; }, null, { timeout: 10000 });
const state = page => page.evaluate(() => [document.getElementById('shareDialog').open, !document.getElementById('resultScreen').hidden]);

test('手機：先看到圖，傳送的是一張 PNG；Esc、上一頁、點旁邊只收起小視窗；axe-core', async () => {
    const { context, page } = await open(browser, SETS, PHONE);
    await page.addInitScript(IPHONE);
    await finish(page);
    await page.click('#shareBtn');
    await drawn(page);
    assert.equal(await page.textContent('#shareSendText'), '傳送圖片');
    assert.match(await page.getAttribute('#shareImage', 'alt'), /^深蹲 2 下的成績圖卡：.*蹲到位 2／2、每一下 \d(\.\d)? 秒$/);
    assert.deepEqual(await violations(page, '#shareDialog'), []);
    await page.click('#shareSend');
    await page.waitForFunction(() => window.__shared.length === 1);
    const now = new Date(), name = '深蹲_' + now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + '.png';
    assert.deepEqual(await page.evaluate(() => window.__shared[0]), { keys: ['files'], files: [[name, 'image/png', true]] });
    assert.equal(await page.textContent('#shareState'), '已經送到分享選單');
    // 自己關掉分享選單：不寫錯誤；真的不能傳：告訴他可以存圖片
    await page.evaluate(() => { navigator.share = async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); }; });
    await page.click('#shareSend');
    await page.waitForFunction(() => document.getElementById('shareState').textContent === '');
    await page.evaluate(() => { navigator.share = async () => { throw new Error('x'); }; });
    await page.click('#shareSend');
    await page.waitForFunction(() => /請改按「存圖片」/.test(document.getElementById('shareState').textContent));
    await page.keyboard.press('Escape');
    assert.deepEqual(await state(page), [false, true], 'Esc 只收小視窗');
    await page.click('#shareBtn');
    await drawn(page);
    assert.equal(await page.textContent('#shareState'), '', '重新打開是乾淨的');
    await page.goBack();
    await page.waitForFunction(() => !document.getElementById('shareDialog').open);
    assert.deepEqual(await state(page), [false, true], '上一頁只收小視窗');
    await page.click('#shareBtn');
    await drawn(page);
    await page.mouse.click(195, 20);
    assert.deepEqual(await state(page), [false, true], '點旁邊收起來');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('電腦：複製圖片、存圖片（檔名有動作和日期）；瀏覽器不能複製時只剩存檔和文字', async () => {
    const { context, page } = await open(browser, SETS);
    await page.addInitScript(() => {
        window.__copied = [];
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async items => { for (const i of items) window.__copied.push(i.types); }, writeText: async () => {} } });
    });
    await finish(page);
    await page.click('#shareBtn');
    await drawn(page);
    assert.deepEqual([await page.textContent('#shareSendText'), (await page.textContent('#shareWords')).trim()], ['複製圖片', '複製文字']);
    await page.click('#shareSend');
    await page.waitForFunction(() => window.__copied.length === 1);
    assert.deepEqual(await page.evaluate(() => window.__copied), [['image/png']]);
    assert.match(await page.textContent('#shareState'), /貼上就好/);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#shareSave')]);
    assert.match(file.suggestedFilename(), /^深蹲_\d{8}\.png$/);
    await page.click('#shareClose');
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } }); });
    await page.click('#shareBtn');
    await drawn(page);
    assert.equal(await page.isVisible('#shareSend'), false);
    assert.equal(await page.isVisible('#shareSave'), true);
    await context.close();
});

test('各種螢幕：整張圖和三顆按鈕都在畫面裡，按鈕夠大', async () => {
    const VIEWS = [PHONE, { width: 320, height: 568, mobile: true }, { width: 844, height: 390, mobile: true }, { width: 768, height: 1024, mobile: true }, { width: 1280, height: 800 }];
    await Promise.all(VIEWS.map(async view => {
        const { context, page } = await open(browser, SETS, view), name = view.width + '×' + view.height;
        await page.addInitScript(IPHONE);
        await finish(page);
        await page.click('#shareBtn');
        await drawn(page);
        await page.waitForTimeout(500);
        const bad = await page.evaluate(() => [...document.querySelectorAll('#shareDialog, .ss-art, #shareDialog button')].map(e => [e.id || e.className, e.getBoundingClientRect()])
            .filter(([id, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 || (id !== 'ss-art' && id !== 'shareDialog' && (r.width < 44 || r.height < 44)) || (id === 'ss-art' && r.height < 220))
            .map(([id, r]) => id + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)));
        assert.deepEqual(bad, [], name);
        await context.close();
    }));
});
