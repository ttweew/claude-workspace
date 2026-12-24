// 練得下去（12/24，docs/benchmark.md 第 9～12 項，瀏覽器端到端，假的 AI、合成的火柴人）
//   破紀錄當場說 → 做完問「還能再做幾下」→ 下一組做幾下、休息倒數 → 再做一組照那個目標；每週目標；
//   智慧課表做兩輪：中間休息時人走開不叫他、可以跳過，做完問整套的感覺
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, workout, violations, settings } from './harness.mjs';

const hold = (id, frames) => ({ id, depth: 0, frames });
const squats = n => Array.from({ length: n }, () => rep('squat', { hold: 10, rest: 20 })).flat();
const DAY = 86400000;
const past = (ago, count) => ({ workout: 'squat', date: Date.now() - ago * DAY, minutes: 1, count, clean: count, errors: {}, good: count, close: 0, shallow: 0, best: 60, average: 66, tempo: 2.1, similarity: 90, marks: 'g'.repeat(count), score: 90 });
const store = items => `(() => { try { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1'); ${Object.entries(items).map(([k, v]) => `localStorage.setItem('${k}', ${JSON.stringify(JSON.stringify(v))});`).join(' ')} } catch (e) {} })();`;
const text = (page, id) => page.textContent('#' + id);
const records = page => page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory')));

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('破紀錄當場說；做完問還能再做幾下 → 下一組、下次、課表是同一個答案算的；再做一組照排好的目標，寫第 2 組、和上一組比', async () => {
    // 做 5 下 → 站 25 秒（看成績單、回答、再開鏡頭）→ 做 4 下
    const { context, page } = await open(browser, script([hold('squat', 90), ...squats(5), hold('squat', 750), ...squats(4), hold('squat', 900)]), { width: 390, height: 664, mobile: true });
    await context.addInitScript(store({ workoutHistory: [past(10, 3), past(1, 4)] }));
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '5');
    const { records: broke, said } = await page.evaluate(() => ({ records: window.__toasts.map(t => t.record), said: window.__said }));
    assert.deepEqual(broke, [null, null, null, null, '新紀錄，以前最多 4 下']);
    assert.deepEqual(said.filter(s => /新紀錄/.test(s)), ['5 下，新紀錄'], said.join('｜'));
    assert.equal(await text(page, 'rsNewsText'), '比上次多 1 下，是目前最多的一次');
    assert.equal(await text(page, 'rsWeek'), '最近 7 天運動 2 天，做到每週的目標');

    // 問：三個答案；最重要的「下次可以試試」那一塊沒有被蓋住（iPhone 的 Safari 大約這麼高）
    assert.equal(await text(page, 'rsAskText'), '還能再做幾下？');
    assert.deepEqual(await page.$$eval('#rsPicks button', list => list.map(b => [b.textContent, b.getAttribute('aria-label')])), [['0～1', '還能再做幾下？0～1 下'], ['2～3', '還能再做幾下？2～3 下'], ['4 以上', '還能再做幾下？4 以上 下']]);
    assert.ok(await page.evaluate(() => document.getElementById('rsFix').getBoundingClientRect().bottom <= document.querySelector('#resultScreen .rs-foot').getBoundingClientRect().top), '「下次可以試試」整塊看得到');
    assert.equal(await text(page, 'rsFixTitle'), '做 6 下');
    assert.deepEqual(await violations(page, '#resultScreen'), []);
    const foot = () => page.evaluate(() => Math.round(document.getElementById('rsAgain').getBoundingClientRect().top)), at = await foot();

    await page.click('#rsPicks button:nth-child(3)');
    assert.equal(await text(page, 'rsPlanLine'), '下一組做 7 下');
    assert.match(await text(page, 'rsRestTime'), /^(1:00|0:5\d)$/, '休息 1 分鐘，從做完那一刻算');
    assert.equal(await text(page, 'rsFixTitle'), '做 7 下');
    assert.equal(await foot(), at, '回答之後按鈕不會跳位置');
    assert.deepEqual(await violations(page, '#resultScreen'), []);
    // 按錯了可以重選
    await page.click('#rsRepick');
    await page.click('#rsPicks button:nth-child(1)');
    assert.equal(await text(page, 'rsPlanLine'), '下一組做 4 下');
    // 休息從做完那一刻算：按得快的話還不到 1 秒，是 2:00（12/24 GitHub 的電腦比較快，抓到過一次）
    assert.match(await text(page, 'rsRestTime'), /^(2:00|1:[45]\d)$/);
    assert.deepEqual([await text(page, 'rsFixTitle'), (await text(page, 'rsFixWhy')).slice(0, 8)], ['一樣做 5 下', '你說快做到底了。']);
    assert.deepEqual((await records(page)).map(s => s.effort), [undefined, undefined, 'hard']);
    assert.match(await text(page, 'planLine'), /^深蹲 5 下 → /, '課表跟著改');

    // 再做一組：目標是排好的 4 下
    await page.click('#rsAgain');
    await page.waitForFunction(() => document.getElementById('hudRepsName').textContent === '目標 4', null, { timeout: 20000 });
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '4', null, { timeout: 60000 });
    await page.waitForTimeout(700);
    await page.click('#stopBtn');
    assert.ok((await page.evaluate(() => window.__said)).includes('4 下，完成目標'));
    assert.match(await text(page, 'rsWhen'), /，第 2 組，做了/);
    assert.equal(await text(page, 'rsNewsText'), '比上一組少 1 下');
    assert.equal(await text(page, 'rsGoalText'), '做到目標');
    assert.equal(await page.isHidden('#rsWeek'), true, '同一天第二組不再說');
    // 今天做得最多的是第一組（5 下、快做到底了）：下次照那一組
    assert.equal(await text(page, 'rsFixTitle'), '第一組一樣做 5 下');

    // 休息夠了：出聲講一次（把時鐘往後撥 3 分鐘，不真的等）
    await page.click('#rsPicks button:nth-child(2)');
    await page.evaluate(() => { const real = Date.now; Date.now = () => real() + 180000; });
    await page.waitForFunction(() => document.getElementById('rsRestTime').textContent === '休息夠了', null, { timeout: 3000 });
    await page.waitForTimeout(600);
    assert.equal((await page.evaluate(() => window.__said)).filter(s => s === '休息夠了，可以做下一組').length, 1);
    assert.deepEqual(page.errors, []);

    // 收起來再打開（以前的紀錄）：不再問；選了別的動作，再做一組還是做成績單上這個
    await page.reload();
    await page.evaluate(() => localStorage.setItem('workout', 'plank'));
    await page.reload();
    await page.click('#lastCard');
    assert.equal(await page.isHidden('#rsNext'), true);
    await page.click('#rsAgain');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 20000 });
    assert.equal(await text(page, 'hudRepsName'), '深蹲');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('智慧課表做兩輪：中間休息 1 分鐘倒數，人走開不叫他、不算次數；跳過休息、回來做第二輪；做完問整套的感覺，兩筆都記', async () => {
    const away = Array(270).fill(null);      // 走開 9 秒
    const { context, page } = await open(browser, [...script([hold('squat', 90), ...squats(2), hold('squat', 30)]), ...away, ...script([hold('squat', 120), ...squats(2), hold('squat', 900)])], { width: 390, height: 844, mobile: true });
    await context.addInitScript(store({ workoutGoals: { squat: 2 }, planPicks: ['squat'], planWarm: 0 }));
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#planBox .plan-more summary');
    assert.equal(await text(page, 'planLine'), '深蹲 2 下');
    await page.selectOption('#planRounds', '2');
    assert.equal(await text(page, 'planLine'), '深蹲 2 下，做 2 輪');
    assert.deepEqual(await violations(page, '#planBox'), []);
    await page.click('#planStart');
    await page.waitForFunction(() => /^休息/.test(document.getElementById('activityText').textContent), null, { timeout: 60000 });
    assert.equal(await text(page, 'activityText'), '休息 1 分鐘，接著第 2 輪：深蹲 2 下');
    const saidBefore = (await page.evaluate(() => window.__said)).length;
    // 走開 5 秒：沒有「請站進畫面」、上方沒有大字，次數框一直在倒數
    await page.waitForTimeout(5000);
    const rest = await page.evaluate(() => ({ name: document.getElementById('hudRepsName').textContent, left: document.getElementById('hudReps').textContent, seen: document.getElementById('hudRepsBox').getBoundingClientRect().width > 40,
        status: document.getElementById('poseStatus').textContent, banner: document.getElementById('banner').hidden, said: window.__said }));
    assert.deepEqual([rest.name, rest.seen, rest.status, rest.banner], ['休息', true, '休息中', true]);
    assert.match(rest.left, /^0:5\d$/);
    assert.deepEqual(rest.said.slice(saidBefore).filter(s => /畫面|後退|站/.test(s)), [], rest.said.join('｜'));
    assert.ok(rest.said.some(s => s.startsWith('第 1 輪完成，休息 1 分鐘。剛才平均 ')), rest.said.join('｜'));
    assert.deepEqual(await violations(page, '#activity'), []);
    await page.click('#restSkip');
    assert.equal(await page.isHidden('#restSkip'), true);
    assert.match(await text(page, 'activityText'), /^第 2 輪第 1／1 項：深蹲 2 下/);
    await page.waitForFunction(() => /^課表完成/.test(document.getElementById('activityText').textContent), null, { timeout: 60000 });
    await page.waitForTimeout(600);
    const said = await page.evaluate(() => window.__said);
    assert.ok(said.includes('下一個：深蹲 2 下，站好就開始'), said.join('｜'));
    assert.ok(said.some(s => s.startsWith('課表完成，一共 2 輪。剛才平均 ')), said.join('｜'));
    await page.click('#stopBtn');
    await page.waitForFunction(() => !document.getElementById('resultScreen').hidden, null, { timeout: 10000 });
    assert.match(await text(page, 'autoSummaryBox'), /^這次做了 2 個動作（智慧課表）：深蹲 2 下 → 深蹲 2 下/);
    // 一次做了好幾項：問整套的感覺，沒有倒數
    assert.equal(await text(page, 'rsAskText'), '做完覺得怎樣？');
    await page.click('#rsPicks button:nth-child(1)');
    assert.equal(await text(page, 'rsPlanLine'), '記下了：下次不加，照今天的量做');
    assert.equal(await page.isHidden('#rsRest'), true);
    assert.deepEqual((await records(page)).map(s => [s.count, s.effort]), [[2, 'hard'], [2, 'hard']]);
    // 再做一次同一套（以前做完課表按「再做一組」會變成自由模式，不計次）
    assert.equal(await text(page, 'rsAgain'), '再做一次課表');
    await page.click('#rsAgain');
    await page.waitForFunction(() => /^第 1 輪第 1／1 項：深蹲 2 下/.test(document.getElementById('activityText').textContent), null, { timeout: 20000 });
    assert.equal(await text(page, 'hudRepsName'), '目標 2');
    await page.click('#stopBtn');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('每週目標：設定裡改，首頁「上次的成績」馬上換；會記住；做到了打勾', async () => {
    const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
    await context.addInitScript(store({ workoutHistory: [past(3, 8), past(1, 9), past(1, 7)] }));
    await page.goto(site.base + 'index.html');
    const week = () => page.evaluate(() => [document.getElementById('lastWeekText').textContent, document.getElementById('lastWeek').getAttribute('aria-label')]);
    assert.deepEqual(await week(), ['近 7 天 2 天 ✓', '最近 7 天運動 2 天，做到每週 2 天的目標']);
    await settings(page, () => page.selectOption('#goal-week', '4'));
    assert.deepEqual(await week(), ['近 7 天 2／4 天', '最近 7 天運動 2 天，目標 4 天']);
    await page.reload();
    assert.deepEqual(await week(), ['近 7 天 2／4 天', '最近 7 天運動 2 天，目標 4 天']);
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});
