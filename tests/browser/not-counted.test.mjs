// 太淺、沒有算的那一下（12/27，瀏覽器端到端，假的 AI）：以前次數不動、什麼都不說，新手會以為網站壞了
//   前三下膝蓋只到 138°（網站要 135° 才算一下）→ 每一下都說「太淺，沒有算」，第三下換一種說法；第四下夠低 → 1 下、夠低了；成績單寫有幾下沒算
//   實測「提示有沒有用」：不提示的組不說、看不到；有提示的組會說。測驗：說沒有算，不教怎麼改
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, closeCard, script, rep, settings, workout } from './harness.mjs';

const half = 30, stand = frames => ({ id: 'squat', depth: 0, frames });
// 膝蓋最低 138°：在「135° 才算一下」和「140° 以下才說」的正中間。底部停一下，電腦慢的時候平滑過的角度也到得了那裡
const shy = [{ id: 'squat', depth: i => i / half * 0.28, frames: half + 1 }, { id: 'squat', depth: 0.28, frames: 10 }, { id: 'squat', depth: i => (1 - i / half) * 0.28, frames: half + 1 }, stand(20)];
let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});
const text = (page, id) => page.$eval('#' + id, e => e.textContent.trim());
const NOT = '太淺，沒有算';
// 運動中說的（做完的教練建議不算）
const heard = page => page.evaluate(() => window.__said.filter(t => /沒有算|往後坐| 下/.test(t) && !t.startsWith('教練建議')));

test('蹲太淺沒有算的每一下都說；夠低了就算 1 下、說夠低了；成績單寫有幾下太淺沒算', async () => {
    const { context, page } = await open(browser, script([stand(75), ...shy, ...shy, ...shy, ...rep('squat'), stand(300)]), { width: 390, height: 844, mobile: true });
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '1');
    assert.deepEqual(page.errors, []);
    const toasts = await page.evaluate(() => window.__toasts.map(t => t.text));
    assert.deepEqual(toasts.slice(0, 3), Array(3).fill(NOT + ' · 再蹲低一點才算'), toasts.join('｜'));
    assert.equal(toasts.length, 4);
    assert.match(toasts[3], /^第 1 下/);
    assert.deepEqual(await heard(page), [NOT, NOT, '往後坐，像坐椅子', '1 下，夠低了']);
    assert.equal(await text(page, 'rsCount'), '1');
    assert.equal(await page.$eval('#rowActual .rs-val', e => e.textContent), '3 下太淺，沒有算');
    // 以前會說「每一下都到位，下次做 3 下」
    assert.deepEqual([await text(page, 'rsFixTitle'), await text(page, 'rsFixWhy')], ['再蹲低一點', '有 3 下太淺，沒有算。想像往後坐到椅子上，坐到大腿和地面平行。']);
    const advice = await page.evaluate(() => window.__said.find(t => t.startsWith('教練建議')));
    assert.ok(advice && advice.includes('有 3 下太淺，沒有算') && !advice.includes('每一下都到位'), advice);
    // 紀錄裡還是 1 下：沒算的不會混進去
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory')).map(s => [s.count, s.marks, s.misses])), [[1, 'g', 3]]);
    await context.close();
});

test('從頭到尾都太淺：按「結束」寫做了幾下、最低到幾度，和運動中說的一樣多下', async () => {
    const { context, page } = await open(browser, script([stand(75), ...Array.from({ length: 5 }, () => shy).flat(), stand(900)]), { width: 390, height: 844, mobile: true });
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn');
    await page.waitForFunction(() => window.__toasts.length === 5, null, { timeout: 60000 });
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('notice').open, null, { timeout: 10000 });
    assert.equal(await text(page, 'noticeTitle'), '做了 5 下，都太淺，沒有算');
    assert.match(await text(page, 'noticeText'), /^最低到 1(3[6-9]|40)°，彎到 135° 以下、再伸直才算一下。$/);
    assert.equal(await page.isVisible('#resultScreen'), false, '一下都沒有算：沒有成績單');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('提示有沒有用：不提示的組不說、也看不到；有提示的組會說。做滿了不用重錄', async () => {
    const { context, page } = await open(browser, script([stand(90), ...Array.from({ length: 40 }, () => shy).flat()]), { width: 390, height: 844, mobile: true });
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await settings(page, async () => {
        await page.click('#testToggle');
        await page.fill('#testSubject', 'A');
        await page.selectOption('#testExam', 'trial');
    });
    await page.click('#startBtn');
    await page.waitForFunction(() => document.getElementById('poseStatus').textContent === '已偵測到全身', null, { timeout: 20000 });
    const set = async (id, n) => {
        await page.click(`#testPicks button[data-condition="${id}"]`);
        await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('● 錄製中'), null, { timeout: 12000 });
        const from = await page.evaluate(() => window.__toasts.length);
        await page.waitForFunction(([a, k]) => window.__toasts.length >= a + k, [from, n], { timeout: 30000 });
    };
    const done = async () => {
        await page.click('#testAction');
        await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('✓'), null, { timeout: 10000 });
    };
    await set('try1', 2);
    assert.equal(await page.$eval('#repToast', e => getComputedStyle(e).visibility), 'hidden');
    await done();
    assert.deepEqual(await heard(page), [], '不提示的組');
    assert.equal(await text(page, 'testState'), '✓ 已存好：第 1 組（不提示） 10 下（網站算 0 下。有做滿 10 下就不用重錄，太淺的本來就不算）');
    await set('try2', 1);
    await page.waitForFunction(() => window.__said.includes('太淺，沒有算'), null, { timeout: 5000 });
    assert.equal(await page.$eval('#repToast', e => getComputedStyle(e).visibility), 'visible');
    await done();
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('測驗：開始以後太淺的說沒有算，不教怎麼改；開始以前的不說', async () => {
    const { context, page } = await open(browser, script([stand(60), ...Array.from({ length: 40 }, () => shy).flat()]), { width: 390, height: 844, mobile: true });
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('.workout-btn[data-workout="squat"]');
    await page.waitForFunction(() => document.getElementById('modelScreen').classList.contains('open'));
    await page.click('#msTest');
    await page.waitForFunction(() => window.__said.includes('太淺，沒有算'), null, { timeout: 60000 });
    const said = await page.evaluate(() => window.__said.slice());
    assert.ok(said.indexOf('開始') >= 0 && said.indexOf('開始') < said.indexOf(NOT), said.join('｜'));
    assert.deepEqual(await page.evaluate(() => [...new Set(window.__toasts.map(t => t.text))]), [NOT]);
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    await closeCard(page).catch(() => {});
    assert.deepEqual(page.errors, []);
    await context.close();
});
