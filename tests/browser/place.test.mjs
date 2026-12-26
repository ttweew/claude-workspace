// 教人擺手機、站好（12/22 第二輪打磨 4，瀏覽器端到端，假的 MediaPipe）：
//   站太近 → 面對鏡頭 → 側身：一步一步打勾，說的話和語音同一句；站好變綠再收起來，大字儀表板回來
//   本來就站好的人看不到；自由模式、實測模式、示範影片不出現；數據面板打開時先收起來
//   iPhone：按了同意才量手機的角度；手機斜了排第一步
//   各種螢幕：框在影像裡、不和按鈕互相蓋住、字沒有被切掉
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, serve, open, script, rep, violations, tool } from './harness.mjs';

const PHONE = { width: 390, height: 844, mobile: true };
const stand = (frames, yaw = 0) => ({ id: 'squat', depth: 0, frames, yaw });
// 站太近：腳在畫面外
const close = frames => ({ id: 'squat', depth: 0, frames, edit: lm => lm.map(p => {
    const y = (p.y - 0.12) * 2.1 + 0.12, x = (p.x - 0.5) * 2.1 + 0.5;
    return { ...p, x, y, visibility: y > 1 ? 0.05 : p.visibility };
}) });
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
// 每一格記下畫面上的教學：[說的話, 每一步的狀態, 有沒有變綠]，變了才記；沒出現時記 null
const WATCH = () => {
    window.__place = [];
    const root = document.getElementById('placeGuide'), visible = id => getComputedStyle(document.getElementById(id)).visibility === 'visible';
    const tick = () => {
        const on = document.getElementById('stage').classList.contains('placing');
        const now = on ? [root.querySelector('.pg-say').textContent, [...root.querySelectorAll('.pg-steps li:not([hidden])')].map(l => l.textContent.replace(/\d/, '') + ':' + l.dataset.state).join(' '), root.classList.contains('good'),
            visible('hud') || visible('banner')] : null;
        const last = window.__place[window.__place.length - 1];
        if (!window.__place.length || JSON.stringify(last) !== JSON.stringify(now)) window.__place.push(now);
        requestAnimationFrame(tick);
    };
    tick();
};
async function start(page, id = 'squat', query = '') {
    await page.goto(site.base + 'index.html?workout=' + id + query);
    await ready(page);
    await page.evaluate(WATCH);
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
}
const placing = (page, on = true) => page.waitForFunction(x => document.getElementById('stage').classList.contains('placing') === x, on, { timeout: 15000 });

test('一步一步站好：太近 → 面對鏡頭 → 側身，說的話和語音同一句，變綠之後收起來、大字儀表板回來；axe-core', async () => {
    const { context, page } = await open(browser, script([close(75), stand(60, 1), stand(90), ...rep('squat', { hold: 12 }), stand(300)]), PHONE);
    await page.addInitScript(() => localStorage.setItem('voiceMode', 'full'));
    await start(page);
    await placing(page);
    assert.deepEqual(await violations(page, '#stage'), []);
    await placing(page, false);
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '1', null, { timeout: 30000 });
    const { seen, hud, said } = await page.evaluate(() => ({ seen: window.__place.filter(Boolean), hud: getComputedStyle(document.getElementById('hud')).visibility, said: window.__said }));
    // 很慢的電腦會多說「站進框裡」，那時候真的沒認出人：剛開鏡頭 0.8 秒後（12/23 GitHub 上一次），
    //   或模擬的人從太近瞬間移到定位、要多看幾格才認得（12/25 把網頁調慢 6 倍）。其他三句的順序照樣要對
    const says = seen.map(x => x[0]).filter(s => s && s !== '站進框裡').filter((s, i, a) => s !== a[i - 1]);
    assert.deepEqual(says, ['看不到腳，請往後退', '側身站，才看得出蹲多深', '站好了，開始吧']);
    assert.ok(said.some(s => s.includes('看不到腳，請往後退')), JSON.stringify(said));
    assert.deepEqual(seen.map(x => x[1]).filter((s, i, a) => s !== a[i - 1]), ['全身入鏡:now 側身:next', '全身入鏡:done 側身:now', '全身入鏡:done 側身:done']);
    assert.deepEqual([seen.filter(x => x[2]).length, seen[seen.length - 1][2]], [1, true], '最後變綠');
    assert.ok(seen.every(x => !x[3]), '教學出現時大字儀表板、上方的大字都收著');
    assert.equal(hud, 'visible');
    assert.deepEqual(await page.evaluate(() => window.__place.slice(-1)), [null], '收起來就不再出現');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('本來就側身站好的人看不到；自由模式、實測模式也不出現', async () => {
    await Promise.all([['squat', '', [stand(400)]], ['free', '', [close(400)]], ['squat', '&test=1', [close(400)]]].map(async ([id, query, frames]) => {
        const { context, page } = await open(browser, script(frames), PHONE);
        if (query) await page.addInitScript(() => localStorage.setItem('testMode', JSON.stringify({ on: true, subject: 'A' })));
        await start(page, id, query);
        await page.waitForTimeout(2500);
        assert.deepEqual(await page.evaluate(() => window.__place), [null], id + query);
        await context.close();
    }));
});

test('伏地挺身：站著時叫他側面趴下，框是趴著的，跟著頭朝哪邊翻；趴好就開始', async () => {
    const flip = lm => lm.map(p => ({ ...p, x: 1 - p.x }));
    await Promise.all([[false, undefined], [true, flip]].map(async ([other, edit]) => {
        const lie = { id: 'pushup', depth: 0, frames: 400, edit };
        const { context, page } = await open(browser, script([stand(90), lie]), PHONE);
        await start(page, 'pushup');
        await placing(page);
        const said = await page.evaluate(() => [document.querySelector('.pg-say').textContent, document.querySelector('.pg-shape').getAttribute('viewBox').split(' ').map(Number)]);
        assert.equal(said[0], '側面趴下，手撐好');
        assert.ok(said[1][2] > said[1][3], '框是橫的');
        await page.waitForFunction(() => document.getElementById('placeGuide').classList.contains('good'), null, { timeout: 15000 });
        // 前鏡頭畫面是鏡像的：假 AI 的頭在原始畫面右邊，螢幕上在左邊，框要翻過來
        assert.equal(await page.evaluate(() => document.querySelector('.pg-shape').classList.contains('flip')), !other);
        assert.equal(await page.textContent('.pg-say'), '趴好了，開始吧');
        await context.close();
    }));
});

test('智慧課表換到下一個動作：手機和位置都要重新擺，框換成趴著的；「幾秒後開始數」的卡片還看得到、不疊在一起', async () => {
    await Promise.all([PHONE, { width: 844, height: 390, mobile: true }].map(async view => {
        const sets = [1, 2, 3].flatMap(() => rep('squat', { half: 24, hold: 14, rest: 20 }));
        const { context, page } = await open(browser, script([stand(60), ...sets, stand(900)]), view);
        await page.addInitScript(() => {
            localStorage.setItem('workoutGoals', JSON.stringify({ squat: 3, pushup: 3 }));
            localStorage.setItem('planPicks', JSON.stringify(['squat', 'pushup']));
            localStorage.setItem('planWarm', '0');
        });
        await page.goto(site.base + 'index.html');
        await ready(page);
        await page.click('#planStart');
        await page.waitForFunction(() => localStorage.getItem('workout') === 'pushup', null, { timeout: 40000 });
        await placing(page);
        const now = await page.evaluate(() => {
            const card = document.querySelector('#activity .advice-card'), a = card.getBoundingClientRect(), b = document.querySelector('.pg-panel').getBoundingClientRect();
            return { say: document.querySelector('.pg-say').textContent, card: card.checkVisibility({ visibilityProperty: true }), text: document.getElementById('activityText').textContent,
                hit: a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom };
        });
        assert.equal(now.say, '側面趴下，手撐好');
        assert.deepEqual([now.card, now.hit], [true, false], view.width + ' ' + now.text);
        assert.match(now.text, /^第 2／2 項：伏地挺身 3 下/);
        await context.close();
    }));
});

test('iPhone：按「檢查手機立直」同意之後才量；手機斜了排第一步、語音也講；立直就打勾', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await context.close();
    const { context: ctx, page } = await open(browser, script([stand(4000, 1)]), PHONE);
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
        window.__asked = 0;
        DeviceOrientationEvent.requestPermission = async () => { window.__asked++; return 'granted'; };
        // 手機直拿就是 0 度；Playwright 的 Safari 核心照電腦螢幕算，直的會說 90 度（12/26）
        Object.defineProperty(ScreenOrientation.prototype, 'angle', { configurable: true, get: () => 0 });
        // 假的感測器：__beta 是手機的角度（90 是立直）
        window.__beta = null;
        setInterval(() => { if (window.__beta !== null) window.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta: window.__beta, gamma: 0 })); }, 50);
        localStorage.setItem('voiceMode', 'full');
    });
    await start(page);
    await placing(page);
    assert.deepEqual(await page.evaluate(() => [document.querySelector('.pg-ask').hidden, window.__asked]), [false, 0], '先出現按鈕，不自己跳出詢問');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.pg-row :is(.pg-ask, li:not([hidden])) b')].map(b => b.textContent)), ['1', '2', '3']);
    await page.tap('.pg-ask');
    await page.evaluate(() => { window.__beta = 115; });
    await page.waitForFunction(() => document.querySelector('.pg-say').textContent === '手機往下斜了，立直一點', null, { timeout: 5000 });
    const steps = () => page.evaluate(() => [document.querySelector('.pg-ask').hidden, [...document.querySelectorAll('.pg-steps li:not([hidden])')].map(l => l.dataset.state)]);
    assert.deepEqual(await steps(), [true, ['now', 'done', 'next']]);
    await page.waitForFunction(() => window.__said.some(s => s.includes('手機往下斜了，立直一點')), null, { timeout: 8000 });
    await page.evaluate(() => { window.__beta = 92; });
    await page.waitForFunction(() => document.querySelector('.pg-say').textContent === '側身站，才看得出蹲多深', null, { timeout: 5000 });
    assert.deepEqual(await steps(), [true, ['done', 'done', 'now']]);
    // 同意過：下次開鏡頭按「開始」的那一下直接要，不用再按一次
    assert.equal(await page.evaluate(() => localStorage.getItem('tiltAllowed')), '1');
    // 錄製檔記下手機擺得多歪（12/24，路線圖 133）：先只記著，之後和站直時用身體量的比
    await tool(page, '#dataBtn');
    await page.click('#recordBtn');
    await page.waitForTimeout(700);
    await page.click('#recordBtn');
    const [json] = await Promise.all([page.waitForEvent('download'), page.click('#jsonBtn')]);
    assert.deepEqual(JSON.parse(readFileSync(await json.path(), 'utf8')).meta.phone, { pitch: -2, roll: 0 });
    assert.deepEqual(page.errors, []);
    await ctx.close();
});

test('數據面板打開時先收起來，上方的大字照舊；關掉再回來；按「結束」就沒了', async () => {
    const { context, page } = await open(browser, script([close(4000)]), PHONE);
    await start(page);
    await placing(page);
    await tool(page, '#dataBtn');
    await placing(page, false);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('banner')).visibility), 'visible');
    assert.match(await page.textContent('#banner'), /看不到腳/);
    await tool(page, '#dataBtn');
    await placing(page);
    await page.click('#stopBtn');
    await placing(page, false);
    assert.equal(await page.isVisible('#placeGuide'), false);
    await context.close();
});

test('各種螢幕：框在影像裡、不和按鈕互相蓋住、字沒有被切掉', async () => {
    const VIEWS = [PHONE, { width: 320, height: 568, mobile: true }, { width: 844, height: 390, mobile: true }, { width: 667, height: 375, mobile: true }, { width: 768, height: 1024, mobile: true }, { width: 1440, height: 810 }];
    for (let i = 0; i < VIEWS.length; i += 3) {
        await Promise.all(VIEWS.slice(i, i + 3).flatMap(view => ['squat', 'pushup'].map(async id => {
            const { context, page } = await open(browser, script([stand(4000, 1)]), view), name = view.width + '×' + view.height + ' ' + id;
            await start(page, id);
            await placing(page);
            await page.evaluate(() => {
                window.__bad = () => {
                    const box = e => e.getBoundingClientRect(), out = [];
                    const seen = [...document.querySelectorAll('#toolbar button, #infobar button, #recBar button, #recBar select')].filter(e => e.checkVisibility({ visibilityProperty: true }));
                    const panel = box(document.querySelector('.pg-panel')), shape = box(document.querySelector('.pg-shape')), v = document.getElementById('video');
                    const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
                    for (const e of seen) if (hit(panel, box(e))) out.push('蓋住 ' + (e.id || e.className));
                    const k = Math.min(v.offsetWidth / v.videoWidth, v.offsetHeight / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
                    const l = v.offsetLeft + (v.offsetWidth - w) / 2, t = v.offsetTop + (v.offsetHeight - h) / 2;
                    if (shape.left < l - 1 || shape.right > l + w + 1 || shape.top < t - 1 || shape.bottom > t + h + 1) out.push('框超出影像');
                    if (matchMedia('(orientation: portrait)').matches && panel.top < t + h - 1) out.push('下面那塊蓋到影像');
                    for (const e of document.querySelectorAll('.pg-say, .pg-steps li:not([hidden])')) {
                        const r = box(e);
                        if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push('放不下 ' + e.textContent);
                        if (r.left < panel.left - 1 || r.right > panel.right + 1 || r.top < panel.top - 1 || r.bottom > panel.bottom + 1 || r.bottom > innerHeight) out.push('超出 ' + e.textContent);
                    }
                    return out;
                };
            });
            for (const rec of [false, true]) {
                if (rec) await page.click('#recModeBtn');
                // 框跟著影像移是 AI 算下一格的時候：電腦忙的時候等一下
                await page.waitForFunction(() => !window.__bad().length, null, { timeout: 4000 }).catch(() => {});
                assert.deepEqual(await page.evaluate(() => window.__bad()), [], name + (rec ? ' 錄影控制列' : ''));
            }
            await context.close();
        })));
    }
});
