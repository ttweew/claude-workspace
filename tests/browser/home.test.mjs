// 首頁、設定（12/22 第二輪打磨 3，瀏覽器端到端，假的 MediaPipe）
//   第一個畫面看得到四個動作；手機的分頁按鈕固定在最下面、不蓋住最後一行；有紀錄的人載入時版面不跳
//   設定：導覽列打開、焦點、Esc、手機的「上一頁」、別的頁面連過來、點旁邊收起來
//   手機的「上一頁」：運動中按了是結束這一組、看成績單，不是離開網站
//   更多玩法：影子跟練只開這一次；3D 動作實驗室連到示範並捲到那張卡
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, violations, settled, layered } from './harness.mjs';
import { summarize } from '../../js/analysis/session.js';

const PHONE = { width: 390, height: 844, mobile: true }, PC = { width: 1440, height: 900 };
const DAY = 86400000;
const squat = (ago, mins, score) => {
    const date = Date.now() - ago * DAY;
    const s = summarize('squat', mins.map((min, i) => ({ n: i + 1, min, depth: min <= 90 ? 'good' : 'close', start: i * 3, end: i * 3 + 2, errors: [], similarity: 90 })), date, date + 60000);
    return Object.assign(s, { score, marks: mins.map(m => (m <= 90 ? 'g' : 'c')).join('') });
};
const LIST = [squat(3, [85, 85, 96], 78), squat(1, [85, 85, 85, 98, 85], 85)];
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
async function home(size, { list = null, workout = null, frames = [], path = '' } = {}) {
    const { context, page } = await open(browser, frames, size);
    await context.addInitScript(([l, w]) => {
        try {
            if (l) localStorage.setItem('workoutHistory', JSON.stringify(l));
            if (w && !sessionStorage.getItem('seeded')) localStorage.setItem('workout', w);
            sessionStorage.setItem('seeded', '1');
            localStorage.setItem('cloudAsked', '1');
        } catch (e) {}
        window.__shift = 0;
        new PerformanceObserver(all => { for (const e of all.getEntries()) if (!e.hadRecentInput) window.__shift += e.value; }).observe({ type: 'layout-shift', buffered: true });
    }, [list, workout]);
    await page.goto(site.base + path);
    return { context, page };
}

test('第一次來：手機第一個畫面就看得到四個動作，沒有空的「上次」「我的紀錄」；分頁按鈕在最下面，不蓋住最後一行；axe-core', async () => {
    const { context, page } = await home(PHONE);
    await ready(page);
    const r = await page.evaluate(() => {
        const box = el => el.getBoundingClientRect(), nav = box(document.querySelector('.site-nav'));
        return { bottoms: [...document.querySelectorAll('.workout-btn')].map(b => box(b).bottom), nav: [nav.top, nav.bottom], last: box(document.getElementById('lastCard')).height,
            records: box(document.getElementById('records')).height, tabs: [...document.querySelectorAll('.nav-links a')].map(a => [a.textContent.trim(), Math.round(box(a).width), Math.round(box(a).height)]), tall: document.documentElement.scrollHeight / innerHeight };
    });
    assert.ok(r.bottoms.length === 4 && r.bottoms.every(b => b <= r.nav[0]), '四個動作都在分頁按鈕上面：' + JSON.stringify(r));
    assert.equal(Math.round(r.nav[1]), 844);
    assert.deepEqual([r.last, r.records], [0, 0]);
    assert.deepEqual(r.tabs.map(t => t[0]), ['首頁', '重播分析', '使用說明', '設定']);
    assert.ok(r.tabs.every(t => t[1] >= 44 && t[2] >= 44));
    assert.ok(r.tall < 3, '首頁 ' + r.tall.toFixed(1) + ' 個畫面長（以前 5.5）');
    await page.evaluate(() => scrollTo(0, 1e6));
    assert.ok(await page.evaluate(() => document.querySelector('footer').getBoundingClientRect().bottom <= document.querySelector('.site-nav').getBoundingClientRect().top), '最後一行沒有被蓋住');
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('有紀錄的人：上次幾分、先改什麼、最近 7 天；按鈕上寫上次幾下；載入時版面不跳（手機、電腦）；按了打開成績單', async () => {
    for (const size of [PHONE, PC]) {
        const { context, page } = await home(size, { list: LIST, workout: 'squat' });
        await ready(page);
        await page.waitForTimeout(400);
        const r = await page.evaluate(() => ({ title: document.getElementById('lastTitle').textContent, sub: document.getElementById('lastSub').textContent, week: document.getElementById('lastWeek').getAttribute('aria-label'),
            on: [...document.querySelectorAll('#lastWeek circle')].map(c => c.classList.contains('on')), subs: [...document.querySelectorAll('.wb-sub')].map(s => s.textContent), start: document.getElementById('startBtn').textContent, shift: window.__shift }));
        assert.equal(r.title, '上次深蹲 85 分');
        assert.match(r.sub, /^(先改|下次試試)：/);
        assert.equal(r.week, '最近 7 天運動 2 天，做到每週 2 天的目標');
        assert.deepEqual(r.on, [false, false, false, true, false, true, false]);
        assert.deepEqual(r.subs, ['上次 5 下', '計次 · 看手肘', '計時 · 一直線', '計次 · 看膝蓋']);
        assert.equal(r.start, '開始深蹲 · MediaPipe lite');
        assert.ok(r.shift < 0.01, size.width + ' 寬載入時版面跳了 ' + r.shift);
        await page.click('#lastCard');
        assert.equal(await page.isVisible('#resultScreen'), true);
        assert.deepEqual(page.errors, []);
        await context.close();
    }
});

test('設定：打開焦點在標題、後面不能按；Esc、「上一頁」、點旁邊都收起來，焦點回到「設定」；axe-core', async () => {
    const { context, page } = await home(PC);
    await ready(page);
    const state = () => page.evaluate(() => [!document.getElementById('settingsScreen').hidden, document.querySelector('.page').inert, document.activeElement.id]);
    await page.click('#navSettings');
    assert.deepEqual(await state(), [true, true, 'settingsTitle']);
    assert.equal(new URL(page.url()).hash, '');
    assert.deepEqual(await violations(page, '#settingsScreen'), []);
    await page.keyboard.press('Escape');
    assert.deepEqual(await state(), [false, false, 'navSettings']);
    await page.click('#navSettings');
    await page.waitForTimeout(100);
    await page.goBack();
    assert.deepEqual(await state(), [false, false, 'navSettings'], '「上一頁」收起設定，還在首頁');
    assert.match(page.url(), /\/$/);
    await page.click('#navSettings');
    await page.mouse.click(200, 500);
    assert.deepEqual(await state(), [false, false, 'navSettings'], '點旁邊');
    // 改了馬上記住
    await page.click('#navSettings');
    await page.click('.voice-modes label:has(#voiceErrors)');
    await page.click('#settingsDone');
    await settled(page);
    await page.reload();
    await ready(page);
    assert.equal(await page.isChecked('#voiceErrors'), true);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('別的頁面按「設定」：回到首頁直接打開，網址不留 #settings，重新整理不會又打開；320 寬不超出', async () => {
    const { context, page } = await home({ width: 320, height: 640, mobile: true }, { path: 'help.html' });
    await page.click('.nav-links a[href="./#settings"]');
    await page.waitForFunction(() => document.getElementById('settingsScreen') && !document.getElementById('settingsScreen').hidden, null, { timeout: 10000 });
    assert.equal(new URL(page.url()).hash, '');
    const wide = await page.evaluate(() => { const b = document.querySelector('.st-body'); return [b.scrollWidth - b.clientWidth, document.documentElement.scrollWidth - innerWidth]; });
    assert.ok(wide.every(w => w <= 0), String(wide));
    assert.deepEqual(await violations(page, '#settingsScreen'), []);
    await layered(page);
    await page.reload();
    await ready(page);
    assert.equal(await page.isVisible('#settingsScreen'), false);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('手機的「上一頁」：選 AI 時回首頁；運動中是結束這一組、看成績單；成績單再按回首頁，都沒有離開網站', async () => {
    const { context, page } = await home(PHONE, { frames: script([{ id: 'squat', depth: 0, frames: 60 }, ...rep('squat', { hold: 8 }), ...rep('squat', { hold: 8 }), { id: 'squat', depth: 0, frames: 300 }]) });
    await ready(page);
    const shown = () => page.evaluate(() => ['modelScreen', 'stage', 'resultScreen', 'settingsScreen'].filter(id => !document.getElementById(id).hidden));
    await page.click('[data-workout="squat"]');
    await page.waitForTimeout(500);
    assert.deepEqual(await shown(), ['modelScreen']);
    await page.goBack();
    await page.waitForFunction(() => document.getElementById('modelScreen').hidden, null, { timeout: 5000 });
    assert.deepEqual(await shown(), []);
    await page.click('[data-workout="squat"]');
    await page.waitForTimeout(500);
    await page.click('#msGo');
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '2', null, { timeout: 60000 });
    assert.deepEqual(await shown(), ['stage']);
    await page.goBack();
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 5000 });
    assert.deepEqual(await shown(), ['resultScreen']);
    await page.waitForFunction(() => document.getElementById('rsCount').textContent === '2', null, { timeout: 5000 });   // 數字數上來
    await page.goBack();
    await page.waitForTimeout(200);
    assert.deepEqual(await shown(), []);
    assert.match(page.url(), /\/$/);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('影子跟練：先選 AI、寫清楚是跟著影子做，開鏡頭就有影子；只開這一次，結束後影子的設定還是關著', async () => {
    const { context, page } = await home(PHONE, { frames: script([{ id: 'squat', depth: 0, frames: 90 }, ...rep('squat', { hold: 8 }), { id: 'squat', depth: 0, frames: 600 }]) });
    await ready(page);
    await page.click('#playShadow');
    assert.equal(await page.textContent('#msTitle'), '影子跟練：深蹲');
    assert.equal(await page.textContent('#msGo'), '跟著影子做深蹲');
    await page.waitForTimeout(500);
    await page.click('#msGo');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    assert.equal(await page.isChecked('#shadowToggle'), true);
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    assert.equal(await page.isChecked('#shadowToggle'), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('shadowOn')), null);
    // 打開選 AI 的畫面又按「換動作」：也還回去
    if (await page.isVisible('#resultScreen')) await page.click('#rsDone');
    await page.click('#playShadow');
    await page.waitForTimeout(500);
    await page.click('#msBack');
    await page.waitForFunction(() => document.getElementById('modelScreen').hidden, null, { timeout: 5000 });
    assert.equal(await page.isChecked('#shadowToggle'), false);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('3D 動作實驗室：連到重播分析的示範，直接捲到那張卡；雙人對戰連得到', async () => {
    const { context, page } = await home(PC);
    await page.click('.play-card[href^="replay.html"]');
    await page.waitForFunction(() => { const c = document.getElementById('labCard'); return c && c.getBoundingClientRect().height > 100 && c.getBoundingClientRect().top >= 0 && c.getBoundingClientRect().top < 200; }, null, { timeout: 20000 });
    assert.deepEqual(page.errors, []);
    assert.equal(await (await page.request.get(site.base + 'battle.html')).ok(), true);
    await context.close();
});
