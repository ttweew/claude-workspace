// 教得更好（12/24，docs/benchmark.md 第 5～8 項，瀏覽器端到端，假的 AI、合成的火柴人）
//   提醒了還是一樣就換一種說法、改好了說一聲；成績單「怎麼練」；太難就換簡單的版本；上次要改的改好了；課表先暖身
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, leaning, workout, violations } from './harness.mjs';

const hold = (id, frames) => ({ id, depth: 0, frames });
const squats = n => Array.from({ length: n }, () => rep('squat', { hold: 10, rest: 20 })).flat();
// 蹲下去時上身太前傾；站直的那一段照常（不然看起來像彎著腰走路）
const LEAN = leaning(28);
const leans = n => Array.from({ length: n }, () => rep('squat', { hold: 10, rest: 20 }).map((part, i) => (i < 3 ? { ...part, edit: LEAN } : part))).flat();
const DAY = 86400000;
const past = (ago, more = {}) => ({ workout: 'squat', date: Date.now() - ago * DAY, minutes: 1, count: 10, clean: 10, errors: {}, good: 10, close: 0, shallow: 0, best: 60, average: 66, tempo: 2.1, similarity: 90, ...more });
const store = items => `(() => { try { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1'); ${Object.entries(items).map(([k, v]) => `localStorage.setItem('${k}', ${JSON.stringify(JSON.stringify(v))});`).join(' ')} } catch (e) {} })();`;
const text = (page, id) => page.textContent('#' + id);
const reps = n => new Function(`return document.getElementById('hudReps').textContent === '${n}'`);

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('提醒了還是一樣：第二次換一種說法；改好了說「改好了」；成績單說後來就改過來了，不用另外練', async () => {
    const { context, page } = await open(browser, script([hold('squat', 90), ...leans(5), ...squats(3), hold('squat', 600)]), { width: 390, height: 844, mobile: true });
    await workout(page, site.base, 'squat', reps(8));
    const { said, notes } = await page.evaluate(() => ({ said: window.__said, notes: window.__toasts.map(t => t.record) }));
    const cues = said.filter(s => /^\d+ 下/.test(s));
    assert.deepEqual(cues.slice(0, 6), ['1 下', '2 下，胸口挺起來', '3 下', '4 下', '5 下，肚臍對著正前方', '6 下，改好了'], said.join('｜'));
    assert.deepEqual(notes, [null, null, null, null, null, '上身前傾改好了', null, null]);
    assert.deepEqual([await text(page, 'rsFixTitle'), await text(page, 'rsFixWhy')], ['一開始就胸口挺起來', '第 1、2、3、4、5 下上身前傾，後來就改過來了。下次從第一下就這樣做。']);
    assert.deepEqual([await page.isHidden('#rsHow'), await page.isHidden('#rowDrill')], [true, true]);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('一直沒改：成績單給一個練習，按「怎麼練」就打開、圖會動；說快做到底了，換成簡單的版本，課表也先說', async () => {
    const { context, page } = await open(browser, script([hold('squat', 90), ...leans(5), hold('squat', 900)]), { width: 320, height: 640, mobile: true });
    await workout(page, site.base, 'squat', reps(5));
    assert.equal(await text(page, 'rsFixTitle'), '胸口挺起來');
    assert.equal(await page.textContent('#rowDrill .rs-val'), '扶門框深蹲');
    await page.click('#rsHow');
    await page.waitForTimeout(700);
    const at = await page.evaluate(() => {
        const row = document.getElementById('rowDrill'), top = row.querySelector('summary').getBoundingClientRect().top;
        return { open: row.open, seen: top >= document.querySelector('#resultScreen .rs-bar').getBoundingClientRect().bottom && top < innerHeight / 2, focus: row.querySelector('summary') === document.activeElement, wide: document.documentElement.scrollWidth > innerWidth };
    });
    assert.deepEqual(at, { open: true, seen: true, focus: true, wide: false }, '打開、標題沒有被上面那一條蓋住、鍵盤從這裡繼續');
    assert.deepEqual(await page.$$eval('#drillBox .drill-need, #drillBox .drill-dose', list => list.map(x => x.textContent)), ['要準備：門框或柱子', '10 下，做 2 組']);
    assert.equal(await page.locator('#drillBox .drill-steps li').count(), 3);
    assert.match(await page.textContent('#drillBox .drill-note'), /哪裡會痛就停/);
    const bones = () => page.getAttribute('#drillBox .demo-bones', 'd');
    const first = await bones();
    await page.waitForFunction(d => document.querySelector('#drillBox .demo-bones').getAttribute('d') !== d, first, { timeout: 6000 });
    assert.deepEqual(await violations(page, '#rowDrill'), []);

    // 5 下就快沒力了（不到起步 10 下的一半以上）：先做簡單的版本
    await page.click('#rsPicks button:nth-child(1)');
    assert.equal(await page.textContent('#rowDrill .rs-val'), '先做椅子深蹲');
    assert.equal(await page.textContent('#drillBox .drill-lead'), '做 5 下就快沒力了，先做簡單的版本。');
    assert.match(await page.textContent('#planSteps li:first-child .plan-why'), /；太累就坐到椅子再站起來$/);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('上次要改的這次改好了：接在「和上次比」後面；示範的線條和文字在寬的畫面並排', async () => {
    const { context, page } = await open(browser, script([hold('squat', 30)]), { width: 1024, height: 768 });
    await context.addInitScript(store({ workoutHistory: [past(9, { clean: 4, errors: { lean: 6 } }), past(2, { count: 8, clean: 8, good: 8 }), past(1, { count: 9, clean: 3, good: 9, errors: { heel: 6 } })] }));
    await page.goto(site.base + 'index.html');
    await page.click('#lastCard');
    assert.equal(await page.textContent('#rowDrill .rs-val'), '拉小腿');
    await page.click('#rsHow');
    const box = await page.evaluate(() => { const a = document.querySelector('#drillBox svg').getBoundingClientRect(), b = document.querySelector('#drillBox .drill-words').getBoundingClientRect(); return [a.right <= b.left, a.width > 150]; });
    assert.deepEqual(box, [true, true]);
    assert.deepEqual(await violations(page, '#resultScreen'), []);
    await context.close();

    const next = await open(browser, script([hold('squat', 30)]), { width: 390, height: 844, mobile: true });
    await next.context.addInitScript(store({ workoutHistory: [past(9, { clean: 4, errors: { lean: 6 } }), past(2, { count: 8, clean: 8, good: 8 })] }));
    await next.page.goto(site.base + 'index.html');
    await next.page.click('#lastCard');
    assert.equal(await text(next.page, 'rsNewsText'), '比上次少 2 下，但是上身前傾沒有了');
    assert.equal(await next.page.isHidden('#rowDrill'), true);
    assert.deepEqual([...page.errors, ...next.page.errors], []);
    await next.context.close();
});

test('課表先暖身：大火柴人帶著動、次數框倒數，這時候蹲的不算；跳過就馬上講第一項；做完再做一次不用再暖', async () => {
    const { context, page } = await open(browser, script([hold('squat', 60), ...squats(6), hold('squat', 900)]), { width: 390, height: 664, mobile: true });
    await context.addInitScript(store({ workoutGoals: { squat: 2 }, planPicks: ['squat'] }));
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    assert.equal(await text(page, 'planLine'), '暖身 2 分鐘 → 深蹲 2 下');
    // 可以關掉，會記住
    await page.click('#planBox .plan-more summary');
    await page.uncheck('#planWarm');
    assert.equal(await text(page, 'planLine'), '深蹲 2 下');
    await page.reload();
    assert.equal(await page.isChecked('#planWarm'), false);
    await page.click('#planBox .plan-more summary');
    await page.check('#planWarm');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#planStart');
    await page.waitForFunction(() => !document.getElementById('warmCard').hidden, null, { timeout: 30000 });
    // 開始時站著、接著蹲了兩下（約 7 秒）：暖身不算次數、也不提醒
    await page.waitForTimeout(8000);
    const warm = await page.evaluate(() => {
        const box = s => document.querySelector(s).getBoundingClientRect(), card = box('#warmCard'), ring = box('#hudRepsBox');
        return { step: document.querySelector('.warm-step').textContent, name: document.querySelector('.warm-name').textContent, left: document.getElementById('hudReps').textContent, title: document.getElementById('hudRepsName').textContent,
            status: document.getElementById('poseStatus').textContent, apart: card.bottom <= ring.top, art: box('.warm-art').height, activity: getComputedStyle(document.getElementById('activity')).visibility, toasts: window.__toasts.length, said: window.__said.slice(),
            wide: document.documentElement.scrollWidth > innerWidth };
    });
    assert.deepEqual([warm.step, warm.name, warm.title, warm.status, warm.activity, warm.toasts, warm.wide], ['暖身 1／5', '原地踏步', '暖身', '暖身中', 'hidden', 0, false]);
    assert.match(warm.left, /^0:2\d$/);
    assert.ok(warm.apart && warm.art > 150, '卡片不蓋到倒數的圈、火柴人夠大：' + warm.art);
    assert.deepEqual(warm.said.filter(s => s.trim()), ['暖身 2 分鐘，先原地踏步，膝蓋抬高']);
    assert.deepEqual(await violations(page, '#warmCard'), []);
    await page.click('.warm-skip');
    assert.equal(await page.isHidden('#warmCard'), true);
    assert.equal(await text(page, 'activityText'), '第 1／1 項：深蹲 2 下；最後一項');
    await page.waitForFunction(() => /^課表完成/.test(document.getElementById('activityText').textContent), null, { timeout: 60000 });
    const said = await page.evaluate(() => window.__said);
    assert.equal(said.filter(s => s === '課表開始：深蹲 2 下').length, 1, said.join('｜'));
    await page.waitForTimeout(500);
    await page.click('#stopBtn');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory')));
    assert.deepEqual(saved.map(s => s.count), [2], '暖身時蹲的沒有算進去');
    // 剛運動完：課表不用再暖身，再做一次也是
    assert.equal(await text(page, 'planLine'), '深蹲 2 下');
    await page.click('#rsAgain');
    await page.waitForFunction(() => document.getElementById('hudRepsName').textContent === '目標 2', null, { timeout: 20000 });
    assert.equal(await page.isHidden('#warmCard'), true);
    // 暖身到一半自己換動作、關鏡頭：卡片收起來（這裡沒有在暖身，只確認沒有留下來）
    await page.click('#stopBtn');
    assert.deepEqual(page.errors, []);
    await context.close();
});
