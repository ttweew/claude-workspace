// 2 分鐘動作體檢（12/24，瀏覽器端到端，js/analysis/checkup.js、js/ui/check-card.js）
//   首頁按「開始體檢」→ 一項接一項、只報次數不糾正 → 忘了轉身的那一下不算 → 棒式撐不住就停 → 自動看四項結果和先練哪一個
//   → 不存成一次運動 → 首頁那一列、課表跟著換 → 再打開看結果
//   蹲得很淺的人（12/27）：平常不算的也報數、照樣換下一項，結果寫太淺
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, serve, open, violations, ROOT } from './harness.mjs';
import { film, FRAME, PHONES } from '../person.mjs';
import { checkScript } from '../checkup.mjs';

// 模擬的手機是直的、假鏡頭是橫的：左右照比例縮，人的形狀不變（和 plan.test.mjs 一樣）
const squeeze = FRAME.w / FRAME.h * 480 / 640;
const frames = options => film(checkScript(options), PHONES.椅子上).frames.map(f => f.landmarks.map(([x, ...rest]) => [0.5 + (x - 0.5) * squeeze, ...rest]));
// 膝蓋 3 下都往內夾、右腳在前比較淺、棒式撐 7 秒；側面多做 1 下（忘了轉身）
const PERSON = frames({ n: 3, cave: [0.08, 0.08, 0.08], weak: 0.12, hold: 7, wrong: 1 });

// 測試不用做 5 下：每一項深蹲改成 3 下（規則說至少看到 3 下）
async function threeEach(context) {
    const body = readFileSync(ROOT + '/js/analysis/checkup.js', 'utf8');
    assert.equal(body.split('goal: 5').length, 3);
    await context.route('**/js/analysis/checkup.js*', r => r.fulfill({ body: body.replaceAll('goal: 5', 'goal: 3'), contentType: 'text/javascript' }));
}

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('動作體檢：四項量完自動看結果；不糾正、不存成一次運動；首頁和課表跟著換', async () => {
    const { context, page } = await open(browser, PERSON, { width: 390, height: 844, mobile: true });
    await threeEach(context);
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    assert.deepEqual(await page.$$eval('#checkTitle, #checkText, #checkStart', l => l.map(e => e.textContent)), ['先做 2 分鐘動作體檢', '看蹲多低、膝蓋、左右、核心，找出先練哪一個', '開始體檢']);
    assert.equal(await page.isVisible('#checkSee'), false);
    await page.click('#checkStart');
    const card = text => page.waitForFunction(t => document.getElementById('activityText').textContent.includes(t), text, { timeout: 40000 });
    await card('第 1／4 項：側面深蹲');
    assert.equal(await page.textContent('#activityTitle'), '動作體檢');
    await card('第 2／4 項：面對手機深蹲');
    await card('第 3／4 項：弓箭步，左右腳各 3 下');
    await card('第 4／4 項：棒式 30 秒，撐不住就停');
    // 棒式 7 秒就下來：不用撐滿，自動看結果
    await page.waitForFunction(() => !document.getElementById('checkScreen').hidden, null, { timeout: 60000 });
    const said = await page.evaluate(() => window.__said);
    assert.match(said.join('｜'), /動作體檢，一共 4 項。側面站好，深蹲 5 下/);
    assert.ok(said.some(t => t.startsWith('轉過來面對手機')) && said.includes('面對手機做才算') && said.includes('體檢做完了'), said.join('｜'));
    assert.ok(!said.some(t => /膝蓋往外|膝蓋對準|再低一點|再蹲低/.test(t)), '量的時候不糾正：' + said.join('｜'));
    const rows = await page.$$eval('#ckRows li', l => l.map(li => [li.className.replace('ck-row ', ''), li.querySelector('.ck-name').textContent, li.querySelector('.ck-tag').textContent, li.querySelector('.ck-value').textContent]));
    assert.deepEqual(rows, [['good', '蹲得夠低', '做得好', '3 下裡 3 下到位'], ['wrong', '膝蓋方向', '先練這個', '3 下裡 3 下往內夾'], ['wrong', '左右平衡', '先練這個', '右腳在前比較淺'], ['wrong', '核心力量', '先練這個', rows[3][3]]]);
    assert.match(rows[3][3], /^撐了 [67] 秒$/);
    assert.equal(await page.textContent('#ckFixTitle'), '站寬一點蹲');
    assert.match(await page.textContent('#ckFixWhy'), /^膝蓋方向：3 下裡 3 下往內夾。/);
    assert.equal(await page.isVisible('#ckHow'), true);
    await page.click('#ckHow');
    assert.equal(await page.isVisible('#ckDrillBox .drill-steps'), true);
    assert.deepEqual(await violations(page), []);
    for (const width of [320, 844]) {
        await page.setViewportSize({ width, height: 640 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('checkScreen').scrollWidth <= innerWidth), true, width + ' 寬不會左右捲');
    }
    // 不是一次運動；存在這台裝置的只有數字
    assert.equal(await page.evaluate(() => localStorage.getItem('workoutHistory')), null);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('checkups')));
    assert.deepEqual([saved.length, Object.keys(saved[0].rows), saved[0].rows.knees], [1, ['depth', 'knees', 'sides', 'core'], { n: 3, cave: 3 }]);
    await page.click('#ckDone');
    assert.equal(await page.isVisible('#checkScreen'), false);
    assert.match(await page.textContent('#checkTitle'), /^體檢 \d+\/\d+：先練膝蓋方向$/);
    await page.click('#planBox .plan-more summary');
    assert.match(await page.textContent('#planSteps li:first-child .plan-why'), /體檢時有 3 下膝蓋內夾/);
    // 再打開看；按「開始課表」就開始
    await page.click('#checkSee');
    assert.equal(await page.textContent('#ckAgain'), '開始課表');
    await page.click('#ckAgain');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 20000 });
    assert.equal(await page.isVisible('#checkScreen'), false);
    await page.waitForFunction(() => document.getElementById('activityTitle').textContent === '智慧課表', null, { timeout: 20000 });
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('會痛的那一項可以跳過；做到一半按「結束」：量到的先看，沒做的寫沒做', async () => {
    const { context, page } = await open(browser, frames({ n: 5 }), { width: 844, height: 390, mobile: true });
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#checkStart');
    await page.waitForFunction(() => document.getElementById('activityText').textContent.includes('第 2／4 項'), null, { timeout: 60000 });
    assert.equal(await page.textContent('#restSkip'), '跳過這一項');
    await page.click('#restSkip');
    await page.waitForFunction(() => document.getElementById('activityText').textContent.includes('第 3／4 項'), null, { timeout: 5000 });
    await page.click('#stopBtn');
    await page.waitForFunction(() => !document.getElementById('checkScreen').hidden, null, { timeout: 10000 });
    assert.deepEqual(await page.$$eval('#ckRows .ck-value', l => l.map(e => e.textContent)), ['5 下裡 5 下到位', '這次沒做', '這次沒做', '這次沒做']);
    assert.deepEqual([await page.isVisible('#ckFix'), await page.textContent('#ckAgain')], [false, '再測一次'], '沒量完，不說都做得好');
    // 按 Esc 收起來，焦點回到那一列
    await page.keyboard.press('Escape');
    assert.equal(await page.isVisible('#checkScreen'), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'checkStart');
    assert.deepEqual(page.errors, []);
    await context.close();
});

// 12/27：以前次數不動、不說話，或一直說「面對手機做才算」，停在第 1、2 項
test('蹲得很淺的人：每一下都報數、換得到下一項；結果寫太淺、先練蹲得夠低，接著開始課表', async () => {
    const { context, page } = await open(browser, frames({ n: 3, deep: 134, cave: [0, 0, 0], hold: 5 }), { width: 390, height: 844, mobile: true });
    await threeEach(context);
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    // 每一項次數框寫過的數字
    await page.evaluate(() => {
        window.__counts = {};
        const box = document.getElementById('hudReps'), card = document.getElementById('activityText');
        new MutationObserver(() => {
            const step = /第 (\d)／4 項/.exec(card.textContent);
            if (step) (window.__counts[step[1]] ??= new Set()).add(box.textContent.trim());
        }).observe(box, { childList: true, characterData: true, subtree: true });
    });
    await page.click('#checkStart');
    await page.waitForFunction(() => !document.getElementById('checkScreen').hidden, null, { timeout: 120000 });
    const said = await page.evaluate(() => window.__said);
    for (const n of [1, 2]) assert.ok(said.filter(t => t === n + ' 下').length >= 2, '側面、面對手機都報「' + n + ' 下」：' + said.join('｜'));
    assert.ok(!said.some(t => /面對手機做才算|側面做才算|沒有算|再蹲低|再 \d 下/.test(t)), said.join('｜'));
    const counts = await page.evaluate(() => Object.fromEntries(Object.entries(window.__counts).map(([k, v]) => [k, [...v]])));
    for (const step of ['1', '2']) assert.ok(counts[step].includes('1') && counts[step].includes('2'), '第 ' + step + ' 項的次數框：' + JSON.stringify(counts));
    const rows = await page.$$eval('#ckRows li', l => l.map(li => [li.querySelector('.ck-tag').textContent, li.querySelector('.ck-value').textContent, li.querySelector('.ck-note')?.textContent ?? '']));
    assert.deepEqual([rows[0].slice(0, 2), rows[1], rows[2].slice(0, 2)], [['先練這個', '3 下裡 0 下到位'], ['沒看到', '蹲得太淺，看不出來', '再低一點，才看得到膝蓋有沒有往內夾'], ['做得好', '左右差不多']]);
    assert.match(rows[0][2], /^大腿平均差 [3-6]\d° 才和地面平行$/);
    assert.deepEqual([await page.textContent('#ckFixTitle'), await page.textContent('#ckAgain')], ['椅子深蹲', '開始課表'], '馬上再測還是一樣，先去練');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('checkups'))[0].rows.knees), { n: 0, cave: 0, shy: 3 });
    assert.deepEqual(page.errors, []);
    await context.close();
});
