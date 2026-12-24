// 測驗 1 分鐘（12/24，瀏覽器端到端，假的 AI；秒數改短，其他和真的一樣）：
//   選動作 → 測驗 → 站好自動倒數 → 做對、上身前傾、太淺各一下 → 只算做對的、當場說不算的原因 → 時間到自動結束 → 成績單、再考一次
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, serve, open, script, rep, leaning, closeCard, settings, violations } from './harness.mjs';

const SECONDS = 13;
const half = 22, squat = (extra = {}) => rep('squat', { half, rest: 14, ...extra });
const shallow = [{ id: 'squat', depth: i => i / half * 0.55, frames: half + 1 }, { id: 'squat', depth: i => (1 - i / half) * 0.55, frames: half + 1 }, { id: 'squat', depth: 0, frames: 14 }];
// 站 4 秒，然後：做對、上身前傾、做對、太淺，一直輪
const FRAMES = script([{ id: 'squat', depth: 0, frames: 120 }, ...Array.from({ length: 20 }, () => [...squat(), ...squat({ edit: leaning(28) }), ...squat(), ...shallow]).flat(2)]);
const RULES = readFileSync(new URL('../../js/analysis/strict.js', import.meta.url), 'utf8');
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
async function start(id = 'squat') {
    const { context, page } = await open(browser, FRAMES, { width: 390, height: 844, mobile: true });
    assert.ok(RULES.includes('    seconds: 60,'));
    await context.route('**/js/analysis/strict.js*', route => route.fulfill({ body: RULES.replace('    seconds: 60,', '    seconds: ' + SECONDS + ','), contentType: 'text/javascript' }));
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click(`.workout-btn[data-workout="${id}"]`);
    await page.waitForFunction(() => document.getElementById('modelScreen').classList.contains('open'));
    return { context, page };
}

test('考一次：站好自動倒數，不到位的不算、當場說為什麼，時間到自己結束；成績單寫合格幾下，可以再考一次', async () => {
    const { context, page } = await start();
    assert.equal(await text(page, 'msTest'), '測驗 1 分鐘不到位的不算，當場說為什麼');
    await page.click('#msTest');
    await page.waitForFunction(() => document.getElementById('activityTitle').textContent === '測驗 1 分鐘', null, { timeout: 20000 });
    await page.waitForFunction(() => document.getElementById('countdown').textContent === '3', null, { timeout: 20000 });
    await page.waitForFunction(() => /^不算：/.test(document.getElementById('repToast').textContent), null, { timeout: 30000 });
    // 次數框：只有合格的幾下；上面是剩幾秒
    assert.match(await text(page, 'hudRepsName'), /^0:\d\d$/);
    assert.match(await text(page, 'activitySure'), /^剩 \d+ 秒$/);
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 40000 });
    await page.waitForFunction(() => !document.getElementById('resultScreen').hidden, null, { timeout: 5000 });
    await page.waitForTimeout(900);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory')));
    const s = saved.at(-1), valid = [...s.marks].filter(m => m === 'g').length;
    assert.deepEqual(s.strict, { seconds: SECONDS, valid });
    assert.ok(valid >= 1 && s.count > valid, JSON.stringify(s));
    assert.deepEqual([await text(page, 'rsName'), await text(page, 'rsCount'), await text(page, 'rsUnit'), await text(page, 'rsAgain')], ['深蹲測驗', String(valid), '下合格', '再考一次']);
    assert.match(await text(page, 'rsTiles'), new RegExp('做了' + s.count + ' 下不算' + (s.count - valid) + ' 下$'));
    assert.equal(await page.isHidden('#rsNext'), true, '考完不問「還能再做幾下」');
    const said = await page.evaluate(() => window.__said.slice());
    assert.ok(said.includes('開始') && said.includes('時間到，合格 ' + valid + ' 下'), JSON.stringify(said));
    assert.ok(said.some(t => /^不算，(上身前傾|不夠低)$/.test(t)), JSON.stringify(said));
    const during = said.slice(said.indexOf('開始'), said.findIndex(t => t.startsWith('時間到')));      // 考完的教練建議不算
    assert.ok(!during.some(t => /胸口|再低一點/.test(t)), '考試時不教怎麼改：' + JSON.stringify(during));
    assert.deepEqual(await violations(page, '#resultScreen'), []);
    // 再考一次：直接又是測驗
    await page.click('#rsAgain');
    await page.waitForFunction(() => document.getElementById('activityTitle').textContent === '測驗 1 分鐘' && !document.getElementById('stage').hidden, null, { timeout: 20000 });
    // 考到一半按「結束」：不算測驗，當平常的運動
    await page.waitForFunction(() => Number(document.getElementById('hudReps').textContent) >= 1, null, { timeout: 40000 });
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    const list = await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory')));
    assert.equal(list.length, 2);
    assert.equal(list[1].strict, undefined);
    assert.equal(await text(page, 'rsAgain'), '再做一組');
    await closeCard(page);
    assert.match(await page.$eval('#historyList', e => e.textContent), /深蹲測驗 13 秒：合格 \d+ 下/);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('棒式沒有測驗；實測模式開著時沒有；平常按「開始」照舊', async () => {
    const { context, page } = await start('plank');
    assert.equal(await page.isHidden('#msTest'), true);
    await page.click('#msBack');
    await page.waitForFunction(() => document.getElementById('modelScreen').hidden);
    await settings(page, () => page.click('#testToggle'));
    await page.click('.workout-btn[data-workout="squat"]');
    assert.equal(await page.isHidden('#msTest'), true, '實測那天每一組由主持人排');
    await page.click('#msBack');
    await page.waitForFunction(() => document.getElementById('modelScreen').hidden);
    await settings(page, () => page.click('#testToggle'));
    await page.click('.workout-btn[data-workout="squat"]');
    assert.equal(await page.isVisible('#msTest'), true);
    assert.deepEqual(await violations(page, '#modelScreen'), []);
    await page.click('#msGo');
    await page.waitForFunction(() => /^(?!0$)\d+$/.test(document.getElementById('hudReps').textContent), null, { timeout: 30000 });
    assert.notEqual(await text(page, 'activityTitle'), '測驗 1 分鐘');
    assert.equal(await text(page, 'hudRepsName'), '深蹲');
    assert.deepEqual(page.errors, []);
    await context.close();
});
