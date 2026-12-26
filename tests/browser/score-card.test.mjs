// 成績單（第二輪打磨 1，12/22）：做完按「結束」直接看到成績單；上面的數字和真的做的一樣；點長條看那一下；再做一組、完成、Esc、點開以前的紀錄
import test from 'node:test';
import assert from 'node:assert/strict';
import { BROWSER, launch, serve, open, script, rep, workout, violations, layered } from './harness.mjs';
import { ADVICE } from '../../js/ai/advisor.js';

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
const stand = frames => ({ id: 'squat', depth: 0, frames });
// 腳跟抬起來（29、30 是腳跟，27、28 是腳踝）：越蹲越抬（how 0～1），站直時貼地。以前整下都抬著，站直量到的基準跟著變高，
// 電腦忙、每秒只算 19 格時剛好抓不到最後一下（12/22 用 8～30 格各試一次找到的）
const heel = (lm, how) => lm.map((p, k) => (k === 29 || k === 30 ? { ...p, y: p.y - 0.045 * how } : k === 27 || k === 28 ? { ...p, y: p.y - 0.03 * how } : p));
const down = (d, lift = null) => {
    const edit = how => (lift ? (lm, i) => lift(lm, how(i)) : undefined);
    return [
        { id: 'squat', depth: i => d * i / 24, frames: 25, edit: edit(i => i / 24) }, { id: 'squat', depth: d, frames: 14, edit: edit(() => 1) },
        { id: 'squat', depth: i => d * (1 - i / 24), frames: 25, edit: edit(i => 1 - i / 24) }, stand(12)
    ];
};
// 6 下：第 3 下不夠低，第 5、6 下腳跟離地（第 6 下也不夠低）
const SIX = script([stand(60), ...down(1), ...down(1), ...down(0.8), ...down(1), ...down(1, heel), ...down(0.8, heel), stand(30)]);
const day = 86400000;
const past = (count, ago, extra = {}) => ({ workout: 'squat', date: Date.now() - ago * day, minutes: 1, count, clean: count, errors: {}, good: count, close: 0, shallow: 0, best: 85, average: 86, tempo: 2.1, similarity: 95, ...extra });

async function setup({ size = PHONE, history = [], goals = null, frames = SIX } = {}) {
    const { context, page } = await open(browser, frames, size);
    await page.addInitScript(([list, goal]) => {
        try {
            if (!localStorage.getItem('workoutHistory') && list.length) localStorage.setItem('workoutHistory', JSON.stringify(list));
            if (goal) localStorage.setItem('workoutGoals', JSON.stringify(goal));
            localStorage.setItem('cloudAsked', '1');
        } catch (e) { /* 沒關係 */ }
    }, [history, goals]);
    return { context, page };
}
const card = page => page.evaluate(() => {
    const text = id => document.getElementById(id).textContent, root = document.getElementById('resultScreen');
    return {
        open: !root.hidden, focus: document.activeElement.id, inert: document.querySelector('.page').inert,
        name: text('rsName'), count: text('rsCount') + text('rsUnit'), goal: document.getElementById('rsGoal').hidden ? null : text('rsGoalText'),
        legend: [...document.querySelectorAll('#rsLegend li')].map(li => li.textContent),
        ring: [...document.querySelectorAll('#rsRing .seg')].map(p => p.classList[1]),
        tiles: Object.fromEntries([...document.querySelectorAll('#rsTiles div')].map(d => [d.querySelector('dt').textContent, d.querySelector('dd').textContent])),
        news: document.getElementById('rsNews').hidden ? null : text('rsNewsText'),
        fix: [text('rsFixHead'), text('rsFixTitle'), text('rsFixWhy')],
        rows: Object.fromEntries([...document.querySelectorAll('#resultScreen .rs-row')].filter(r => !r.hidden).map(r => [r.id, r.querySelector('.rs-val').textContent]))
    };
});
const settled = (page, n) => page.waitForFunction(v => document.getElementById('rsCount').textContent === v, String(n), { timeout: 5000 });

test('按「結束」直接看到成績單：幾下、差幾下到目標、每一下的顏色、和上次比、下次先改哪一件事，都在手機的第一個畫面', async () => {
    const { context, page } = await setup({ history: [past(4, 2), past(5, 1)], goals: { squat: 8 } });
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '6');
    await settled(page, 6);
    const c = await card(page);
    assert.equal(c.open, true);
    assert.equal(c.focus, 'rsName', '焦點在標題：螢幕閱讀器從這裡開始念');
    assert.equal(c.inert, true, '後面的首頁不能按');
    assert.deepEqual([c.name, c.count, c.goal], ['深蹲', '6下', '離目標還有 2 下']);
    assert.deepEqual(c.ring, ['good', 'good', 'close', 'good', 'close', 'close', 'none', 'none'], '六下的顏色＋還差的兩格');
    assert.deepEqual(c.legend, ['做對 3 下', '再改一點 3 下']);
    assert.equal(c.tiles['蹲到位'], '4／6');
    assert.equal(c.news, '比上次多 1 下，是目前最多的一次');
    assert.deepEqual(c.fix, ['下次先改這一件事', '腳跟踩穩', '第 5、6 下：腳跟離地了，重心放在腳掌中間。']);
    // 每一個數字都和總結、圖表同一份資料
    const line = await page.evaluate(() => document.querySelector('#summaryLines li').textContent);
    assert.match(line, /^深蹲 6 下：到位 4、再低一點 2/);
    // 第一個畫面就看得到「下次先改這一件事」整塊（不被下面固定的按鈕蓋住）
    const fits = await page.evaluate(() => document.getElementById('rsFix').getBoundingClientRect().bottom <= document.querySelector('#resultScreen .rs-foot').getBoundingClientRect().top);
    assert.equal(fits, true);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('點長條看那一下：先選最差的，點別條換那一下；做錯的部位是紅線；鍵盤左右鍵、手指滑過去也會換', async () => {
    const { context, page } = await setup();
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '6');
    const now = () => page.evaluate(() => ({ title: document.querySelector('.rp-now').textContent, note: document.querySelector('.rp-note').textContent, wrong: document.querySelectorAll('.rp-wrong').length, you: document.querySelectorAll('.rp-you path').length, checked: document.querySelector('.rp-bars input:checked').value }));
    let r = await now();
    assert.match(r.title, /^第 [56] 下，膝蓋 \d+°，\d+ 分$/, '先選分數最差的（腳跟離地的那兩下之一）');
    assert.deepEqual([r.wrong, r.you], [1, 1]);
    await page.click('.rp-bars label:nth-child(3)');
    r = await now();
    assert.match(r.title, /^第 3 下，膝蓋 [78]\d°/);
    assert.match(r.note, /^大腿再低 1\d° 就平行。$/);
    assert.equal(r.wrong, 0, '沒有做錯：沒有紅線');
    await page.keyboard.press('ArrowRight');
    r = await now();
    assert.match(r.title, /^第 4 下，/);
    assert.match(r.note, /^蹲到位了，和標準動作相似 \d+%。$/);
    // 手指按著從第 1 條滑到第 6 條。電腦很忙的時候，手指的動作還在排隊，馬上讀會讀到上一條（12/27，Safari 核心）：等畫面換好
    const reads = title => page.waitForFunction(t => new RegExp(t).test(document.querySelector('.rp-now').textContent), title, { timeout: 5000 });
    const box = await page.locator('.rp-bars').boundingBox();
    await page.mouse.move(box.x + 8, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + 60, { steps: 4 });
    await reads('^第 [34] 下');
    await page.mouse.move(box.x + box.width - 8, box.y + 60, { steps: 4 });
    await page.mouse.up();
    await reads('^第 6 下');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('完成、✕、Esc 都回首頁，焦點在「上次的成績」；按它又打開同一張；重新整理後用存著的紀錄打開；點以前的紀錄也打得開', async () => {
    const { context, page } = await setup({ history: [past(4, 2, { marks: 'gggc', score: 77 }), past(5, 1)] });
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '6');
    const state = () => page.evaluate(() => ({ open: !document.getElementById('resultScreen').hidden, focus: document.activeElement.id, inert: document.querySelector('.page').inert }));
    for (const how of ['#rsDone', '#rsClose', 'Escape']) {
        if (how === 'Escape') await page.keyboard.press('Escape');
        else await page.click(how);
        assert.deepEqual(await state(), { open: false, focus: 'lastCard', inert: false }, how);
        assert.match(await page.textContent('#lastTitle'), /^上次深蹲 \d+ 分$/);
        assert.equal(await page.textContent('#lastSub'), '先改：腳跟踩穩');
        await page.click('#lastCard');
        assert.equal((await state()).open, true, how);
        assert.equal(await page.isVisible('#repPick'), true, '同一張：點長條還看得到每一下');
    }
    await layered(page);
    await page.reload();
    await page.waitForFunction(() => !document.getElementById('lastCard').hidden);
    await page.click('#lastCard');
    await settled(page, 6);
    let c = await card(page);
    assert.deepEqual(c.ring, ['good', 'good', 'close', 'good', 'close', 'close'], '圓環存在紀錄裡');
    assert.deepEqual(c.fix.slice(1), ['腳跟踩穩', '6 下裡有 2 下：腳跟離地了，重心放在腳掌中間。']);
    assert.equal(await page.isVisible('#repPick'), false, '每一下的姿勢沒有存，不出現');
    await page.click('#rsDone');
    // 最早的那一次：和它之前的比（沒有了：第一次做）
    await page.click('#historyBox summary');
    await page.click('#historyList li:last-child button');
    await settled(page, 4);
    c = await card(page);
    assert.deepEqual([c.count, c.tiles['AI 評分'], c.news], ['4下', '77', '第一次做深蹲，下次就有得比了']);
    assert.deepEqual(c.ring, ['good', 'good', 'good', 'close']);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('再做一組：直接開鏡頭、成績單收掉；一下都沒做就結束：回首頁，不跳出上一次的成績單', async () => {
    const { context, page } = await setup();
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '6');
    await page.click('#rsAgain');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.getElementById('resultScreen').hidden), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'stopBtn');
    await page.waitForTimeout(500);
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.getElementById('resultScreen').hidden), true);
    assert.equal(await page.evaluate(() => document.querySelector('.page').inert), false);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('鏡頭打不開時：「再做一組」下面寫原因，成績單還在', async () => {
    const { context, page } = await setup();
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '6');
    await page.evaluate(() => { MediaDevices.prototype.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; });
    await page.click('#rsAgain');
    await page.waitForFunction(() => document.getElementById('rsStatus').textContent.length > 4, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.getElementById('resultScreen').hidden), false);
    assert.equal(await page.textContent('#rsStatus'), await page.textContent('#status'), '和首頁寫的同一句');
    await context.close();
});

for (const [name, size] of [['手機', PHONE], ['320 寬的小手機', { width: 320, height: 640, mobile: true }], ['手機橫拿', { width: 844, height: 390, mobile: true }], ['筆電', { width: 1366, height: 768 }]]) {
    test('成績單 ' + name + '：不左右超出、按鈕夠大、無障礙 0 個問題、每一列都打得開', async () => {
        const { context, page } = await setup({ size, history: [past(5, 1)] });
        await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '6');
        await page.waitForTimeout(900);
        const m = await page.evaluate(() => {
            const root = document.getElementById('resultScreen');
            const small = [...root.querySelectorAll('button, summary')].filter(e => e.offsetParent).map(e => [e.id || e.textContent.slice(0, 12), e.getBoundingClientRect()]).filter(([, r]) => r.height < 43.5 || r.width < 43.5).map(([n]) => n);
            return { over: root.scrollWidth - root.clientWidth, small, fixTop: document.getElementById('rsFix').getBoundingClientRect().top, foot: document.querySelector('#resultScreen .rs-foot').getBoundingClientRect().top };
        });
        assert.equal(m.over, 0);
        assert.deepEqual(m.small, []);
        assert.ok(m.fixTop + 60 < m.foot, '第一個畫面看得到「下次先改這一件事」：' + Math.round(m.fixTop) + ' / ' + Math.round(m.foot));
        for (const row of await page.$$('#resultScreen .rs-row:not([hidden]) > summary')) await row.click();
        // 圖表照實際的寬度畫（收起來的時候量不到寬度）
        const chart = await page.evaluate(() => [document.querySelector('#repChart svg').getBoundingClientRect().width, document.getElementById('repChart').clientWidth]);
        assert.ok(Math.abs(chart[0] - chart[1]) <= 1, chart.join(' / '));
        assert.deepEqual(await violations(page, '#resultScreen'), []);
        assert.deepEqual(page.errors, []);
        await context.close();
    });
}

test('速度建議：運動中不跳出來，做完在成績單最下面問；按了就換 AI 模型，點開以前的紀錄不問', async () => {
    const { context, page } = await setup({ history: [past(4, 2)], frames: script([stand(100), ...down(1), ...down(1), stand(900)]) });
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.evaluate(() => { setInterval(() => { if (!document.getElementById('advice').hidden) window.__jumped = true; }, 50); });
    const measured = page.waitForEvent('console', { predicate: m => m.text().startsWith('速度量測：'), timeout: 60000 });
    await page.click('#startBtn');
    // 假的 AI 很快：量滿之後會建議換 full（量多久見 js/ai/advisor.js 的 ADVICE）
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '2', null, { timeout: 30000 });
    await page.waitForTimeout(ADVICE.warmupMs + (ADVICE.seconds + 3) * 1000 - 6000);
    // Safari 核心在沒有顯示卡的電腦上比較慢，量出來可能是「設定剛好」：那就沒有建議可以問（12/26）；Chromium 一定有
    const fine = (await measured).text().includes('設定剛好');
    if (BROWSER === 'chromium') assert.equal(fine, false);
    await page.click('#stopBtn');
    await page.waitForFunction(() => !document.getElementById('resultScreen').hidden);
    assert.equal(await page.evaluate(() => !!window.__jumped), false, '運動中沒有跳出來');
    assert.equal(await page.isVisible('#rsAdvice'), !fine);
    if (fine) return context.close();
    const advice = await page.textContent('#rsAdviceText');
    // 電腦更慢的時候（12/26：Safari 核心、每 5 秒停一次），量到每秒只算得到 19 格，建議是關掉其他 App：說得對，但是沒有「換 full」可以按
    if (BROWSER !== 'chromium' && /^這台裝置 AI 每秒只算到 \d+ 格/.test(advice)) return context.close();
    assert.match(advice, /full/);
    assert.deepEqual(await violations(page, '#rsAdvice'), []);
    await page.click('#rsAdviceYes');
    assert.equal(await page.isVisible('#rsAdvice'), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('poseModel')), 'full');
    await page.click('#rsDone');
    await page.click('#lastCard');
    assert.equal(await page.isVisible('#rsAdvice'), false);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('存在紀錄裡的圓環、分數被改成奇怪的東西：不會壞掉，也不會變成網頁的程式', async () => {
    const { context, page } = await setup({ history: [past(3, 1, { marks: '<b>', score: '<img src=x onerror=alert(1)>', goal: 'constructor' })] });
    await page.goto(site.base);
    await page.waitForFunction(() => !document.getElementById('lastCard').hidden);
    assert.equal(await page.textContent('#lastTitle'), '上次深蹲 3 下');
    await page.click('#lastCard');
    const c = await card(page);
    assert.deepEqual([c.ring, c.legend, c.goal], [['none'], [], null]);
    assert.equal(c.tiles['AI 評分'], undefined);
    assert.equal(await page.locator('#resultScreen img').count(), 0);
    assert.deepEqual(page.errors, []);
    await context.close();
});
