// 智慧課表、每一下也唸 AI 分數、分享這次的結果（11/14，瀏覽器端到端，假的 AI）
//   首頁的課表卡片（勾選、理由、會記住）→ 按「開始課表」→ 深蹲做到了自動換伏地挺身（先講下一個是什麼）→ 趴好馬上做，第一下就數到 → 課表完成 → 總結列出兩項
//   錄製中不能換下一項（卡片寫原因、照常講「完成目標」），停止錄製才換
//   分享：手機用系統的分享選單，不能用時複製；內容和畫面上的一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAKE_RECOGNITION, launch, serve, open, script, rep, workout, summary, violations, tool, settings } from './harness.mjs';
import { between, crouch, ease, film, FRAME, hump, lunge, lyingAt, PHONES, plank, squat } from '../person.mjs';

const hold = (id, frames) => ({ id, depth: 0, frames });
const squats = n => Array.from({ length: n }, () => rep('squat', { hold: 10, rest: 20 })).flat();
const pushups = n => Array.from({ length: n }, () => rep('pushup', { hold: 10, rest: 20 })).flat();
// 站 3 秒 → 深蹲 3 下 → 站 3 秒 → 趴好 1.5 秒就開始做伏地挺身 3 下（12/23 以前換過去 6 秒內做的都不算）→ 撐著 3 秒
const PLAN = script([hold('squat', 90), ...squats(3), hold('squat', 90), hold('pushup', 45), ...pushups(3), hold('pushup', 90)]);
// 錄製中做到了：深蹲 3 下之後多站 12 秒（等停止錄製），再趴好
const LOCKED = script([hold('squat', 90), ...squats(3), hold('squat', 360), hold('pushup', 300)]);

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

const cardText = page => page.evaluate(() => document.getElementById('activityText').textContent);
const said = page => page.evaluate(() => window.__said.slice());
async function ready(page) {
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
}
// 目標設成 3 下（測試才不用做很久）、課表只做深蹲和伏地挺身
const setup = extra => `(() => { try {
  localStorage.setItem('workoutGoals', JSON.stringify({ squat: 3, pushup: 3 }));
  localStorage.setItem('planPicks', JSON.stringify(['squat', 'pushup']));
  localStorage.setItem('planWarm', '0');      // 暖身另外測（teach.test.mjs）
  ${extra || ''}
} catch (e) {} })();`;
// 次數框（#hudReps）每一格畫出來的樣子：[當時選的動作, 次數框的字, 是不是綠的（做到目標）]，變了才記
// 11/15：GitHub 的測試機器比較慢，抓到換下一項的那一格把上一項的次數（3）寫回次數框、還標成做到目標，下一格才變回 0
// 每次畫面更新前看一次（requestAnimationFrame）：同一段程式裡先寫又改掉的中間值使用者看不到，不算
const WATCH_HUD = `document.addEventListener('DOMContentLoaded', () => {
  const el = document.getElementById('hudReps'), box = document.getElementById('hudRepsBox');
  window.__hud = [];
  if (!el) return;
  let last = '';
  const look = () => {
    const now = [localStorage.getItem('workout'), el.textContent, box.classList.contains('goal-done')];
    if (now.join('|') !== last) { last = now.join('|'); window.__hud.push(now); }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});`;

test('智慧課表：首頁卡片 → 開始課表 → 深蹲做到了自動換伏地挺身（先講下一個）→ 趴好馬上做就數到 → 課表完成 → 總結列出兩項；每一下也唸 AI 分數；320 寬、axe-core', async () => {
    const { context, page } = await open(browser, PLAN, { width: 320, height: 640, mobile: true });
    await context.addInitScript(setup("localStorage.setItem('scoreVoice', '1');"));
    await context.addInitScript(WATCH_HUD);
    await page.goto(site.base + 'index.html');
    await ready(page);
    // 首頁的卡片：一行課表、開始的按鈕；點開看每一項的理由和勾選
    assert.equal(await page.textContent('#planLine'), '深蹲 3 下 → 伏地挺身 3 下');
    assert.equal(await page.isEnabled('#planStart'), true);
    assert.equal(await page.isChecked('#scoreVoiceToggle'), true, '記住打開');
    await page.click('#planBox .plan-more summary');
    const rows = await page.$$eval('#planSteps li', list => list.map(li => ({
        name: li.querySelector('.plan-name').textContent, why: li.querySelector('.plan-why').textContent,
        checked: li.querySelector('input').checked, disabled: li.querySelector('input').disabled
    })));
    assert.deepEqual(rows, [
        { name: '深蹲 3 下', why: '照你設的目標', checked: true, disabled: false },
        { name: '伏地挺身 3 下', why: '照你設的目標', checked: true, disabled: false },
        { name: '棒式 20 秒', why: '還沒有紀錄，先從 20 秒開始', checked: false, disabled: false },
        { name: '弓箭步 10 下', why: '還沒有紀錄，先從 10 下開始', checked: false, disabled: false }
    ]);
    // 勾選會記住；只剩一項時不能再取消
    await page.check('#planSteps input[data-workout="lunge"]');
    assert.equal(await page.textContent('#planLine'), '深蹲 3 下 → 伏地挺身 3 下 → 弓箭步 10 下');
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('planPicks'))), ['squat', 'pushup', 'lunge']);
    await page.uncheck('#planSteps input[data-workout="lunge"]');
    await page.uncheck('#planSteps input[data-workout="pushup"]');
    assert.equal(await page.isDisabled('#planSteps input[data-workout="squat"]'), true, '至少要做一項');
    await page.check('#planSteps input[data-workout="pushup"]');
    assert.equal(await page.textContent('#planLine'), '深蹲 3 下 → 伏地挺身 3 下');
    // 最小的手機：卡片在畫面裡、整頁不左右捲動；axe-core
    const box = await page.$eval('#planBox', el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right }; });
    assert.ok(box.left >= 0 && box.right <= 320, '卡片在畫面裡：' + JSON.stringify(box));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(await violations(page, '#planBox'), []);

    // 開始課表：和選深蹲一樣開鏡頭，卡片寫第幾項、次數框寫目標
    await page.click('#planStart');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('activityTitle').textContent === '智慧課表', null, { timeout: 20000 });
    assert.equal(await cardText(page), '第 1／2 項：深蹲 3 下；做到了自動換伏地挺身');
    assert.equal(await page.textContent('#hudRepsName'), '目標 3');
    assert.equal(await page.evaluate(() => localStorage.getItem('workout')), 'squat');
    // 站好之後講這一項要做什麼
    await page.waitForFunction(() => window.__said.includes('課表開始：深蹲 3 下'), null, { timeout: 20000 });
    // 做到了：自動換伏地挺身，先講下一個是什麼、再講上一項的 AI 評分平均；不另外講「完成目標」
    await page.waitForFunction(() => localStorage.getItem('workout') === 'pushup', null, { timeout: 40000 });
    const mid = await said(page);
    const moved = mid.find(t => t.includes('下一個：'));
    assert.match(moved, /^下一個：伏地挺身 3 下，趴好就開始。剛才平均 \d+ 分$/);
    assert.ok(!mid.some(t => t.includes('完成目標')), '課表換下一項時不講「完成目標」：' + JSON.stringify(mid));
    // 每一下也唸 AI 分數：前兩下「1 下，NN 分」（第 3 下做到目標，換下一項那一句代替）
    assert.match(mid.find(t => t.startsWith('1 下')), /^1 下，\d+ 分/);
    assert.match(mid.find(t => t.startsWith('2 下')), /^2 下，\d+ 分/);
    // 人還站著：卡片寫趴好就開始、次數框是伏地挺身的目標
    assert.equal(await cardText(page), '第 2／2 項：伏地挺身 3 下，趴好就開始');
    assert.equal(await page.textContent('#hudRepsName'), '目標 3');
    assert.equal(await page.textContent('#hudReps'), '0');
    assert.equal(await page.evaluate(() => document.getElementById('hudRepsBox').classList.contains('goal-done')), false, '剛換過去不是做到目標');
    // 趴好了：卡片換成平常的字，馬上做就數到（下面的次數框要出現 1、2）
    await page.waitForFunction(() => document.getElementById('activityText').textContent === '第 2／2 項：伏地挺身 3 下；最後一項', null, { timeout: 20000 });
    // 最後一項做到了：課表完成，不再數
    await page.waitForFunction(() => /^課表完成/.test(document.getElementById('activityText').textContent), null, { timeout: 60000 });
    assert.equal(await cardText(page), '課表完成：深蹲 3 下 → 伏地挺身 3 下；按「結束」看總結');
    // 次數框：換成伏地挺身之後從 0 開始往上數，換下一項的那一格不會把上一項的次數（3）寫回去、也不會標成做到目標
    // （做到目標的那一下直接換下一項，次數框不停在 3；同一個字連續寫兩次算一次）
    const all = await page.evaluate(() => window.__hud);
    const shown = id => all.filter(h => h[0] === id).map(h => h[1]).filter((t, i, list) => t !== list[i - 1]);
    assert.deepEqual(shown('squat'), ['0', '1', '2'], JSON.stringify(all));
    assert.deepEqual(shown('pushup'), ['0', '1', '2'], JSON.stringify(all));
    assert.ok(all.every(h => h[2] === false), '課表換下一項，次數框不會標成做到目標：' + JSON.stringify(all));
    const end = await said(page);
    assert.match(end.find(t => t.includes('課表完成')), /^課表完成，一共 2 項(。剛才平均 \d+ 分)?$/);
    assert.equal(await page.evaluate(() => localStorage.getItem('workout')), 'free');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '鏡頭畫面不左右捲動');
    assert.deepEqual(await violations(page, '#activity'), []);
    await page.waitForTimeout(1000);
    await page.click('#stopBtn');
    await page.waitForFunction(() => !document.getElementById('summary').hidden, null, { timeout: 10000 });
    // 總結：最上面列出這次課表做了哪些；下面是最後一項；兩項各存成一次運動、記著目標
    assert.equal(await page.textContent('#autoSummaryBox'), '這次做了 2 個動作（智慧課表）：深蹲 3 下 → 伏地挺身 3 下（每個動作各存成一次運動，下面是最後一個）');
    const s = await summary(page);
    assert.match(s.lines[0], /^伏地挺身 3 下/);
    assert.ok(s.lines.includes('目標 3 下：達成'), JSON.stringify(s.lines));
    const history = JSON.parse(await page.evaluate(() => localStorage.getItem('workoutHistory')));
    assert.deepEqual(history.map(h => [h.workout, h.count, h.goal]), [['squat', 3, 3], ['pushup', 3, 3]]);
    // 關了鏡頭課表就結束：卡片照新的紀錄重排（目標還是使用者設的 3 下）
    assert.equal(await page.textContent('#planLine'), '深蹲 3 下 → 伏地挺身 3 下');
    assert.deepEqual(page.errors, []);
    await context.close();
});

// 12/27：以前新手卡在伏地挺身，只能按「結束」，後面的都不用做了
test('智慧課表：做不下去的那一項按「跳過這一項」，做了幾下照樣存、換下一項；連點兩下不會多跳；叫教練也可以，說「不用休息」不會跳掉正在做的', async () => {
    // 深蹲 3 下 → 伏地挺身 1 下就撐不住，一直趴著
    const STUCK = script([hold('squat', 90), ...squats(3), hold('squat', 90), hold('pushup', 45), ...pushups(1), hold('pushup', 1200)]);
    const { context, page } = await open(browser, STUCK, { width: 320, height: 640, mobile: true });
    await context.addInitScript(setup("localStorage.setItem('workoutGoals', JSON.stringify({ squat: 3, pushup: 3, plank: 20, lunge: 3 })); localStorage.setItem('planPicks', JSON.stringify(['squat', 'pushup', 'plank', 'lunge'])); localStorage.setItem('voiceChat', '1');"));
    await context.addInitScript(FAKE_RECOGNITION);
    await page.goto(site.base + 'index.html');
    await ready(page);
    await page.click('#planStart');
    await page.waitForFunction(() => /^第 2／4 項：伏地挺身/.test(document.getElementById('activityText').textContent) && document.getElementById('hudReps').textContent === '1', null, { timeout: 60000 });
    assert.equal(await page.textContent('#restSkip'), '跳過這一項');
    const box = await page.locator('#restSkip').boundingBox();
    assert.ok(box.height >= 44 && box.width >= 44 && box.x >= 0 && box.x + box.width <= 320, JSON.stringify(box));
    assert.deepEqual(await violations(page, '#activity'), []);
    // 手快連點兩下：只跳過一項
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForFunction(() => localStorage.getItem('workout') === 'plank', null, { timeout: 5000 });
    await page.waitForTimeout(600);
    assert.match(await cardText(page), /^第 3／4 項：棒式 20 秒/);
    await page.waitForFunction(() => window.__said.some(t => /^下一個：棒式 20 秒，撐好就開始/.test(t)), null, { timeout: 5000 });
    const history = () => page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory') || '[]').map(h => [h.workout, h.count]));
    assert.deepEqual(await history(), [['squat', 3], ['pushup', 1]], '做了 1 下照樣存');
    // 叫教練：不在休息時說「不用休息」不能跳掉正在做的
    await page.evaluate(() => window.__hear('教練我不用休息'));
    await page.waitForFunction(() => window.__said.includes('現在沒有在休息'), null, { timeout: 8000 });
    assert.match(await cardText(page), /^第 3／4 項：棒式/);
    await page.evaluate(() => window.__hear('教練跳過這一項'));
    await page.waitForFunction(() => localStorage.getItem('workout') === 'lunge', null, { timeout: 5000 });
    // 最後一項也可以跳過：課表完成，按鈕不見了
    await page.waitForFunction(() => !document.getElementById('restSkip').hidden, null, { timeout: 5000 });
    await page.click('#restSkip');
    await page.waitForFunction(() => /^課表完成/.test(document.getElementById('activityText').textContent), null, { timeout: 5000 });
    await page.waitForTimeout(1700);
    assert.equal(await page.isHidden('#restSkip'), true);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('智慧課表：錄製中做到了不能換下一項（卡片寫原因、照常講「完成目標」），停止錄製才換過去', async () => {
    const { context, page } = await open(browser, LOCKED);
    await context.addInitScript(setup());
    await page.goto(site.base + 'index.html');
    await ready(page);
    assert.equal(await page.isChecked('#scoreVoiceToggle'), false, '每一下也唸 AI 分數預設關');
    await page.click('#planStart');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('activityTitle').textContent === '智慧課表', null, { timeout: 20000 });
    await tool(page, '#dataBtn');
    await page.click('#recordBtn');
    await tool(page, '#dataBtn');
    await page.waitForFunction(() => /錄製中不能換下一項/.test(document.getElementById('activityText').textContent), null, { timeout: 40000 });
    assert.equal(await cardText(page), '第 1／2 項：深蹲 3 下做到了；錄製中不能換下一項（先停止錄製）');
    assert.equal(await page.evaluate(() => localStorage.getItem('workout')), 'squat');
    const before = await said(page);
    assert.ok(before.includes('3 下，完成目標'), JSON.stringify(before));
    assert.ok(!before.some(t => t.includes('下一個：')));
    // 預設不唸分數
    assert.ok(before.includes('1 下') && before.includes('2 下'), JSON.stringify(before));
    // 停止錄製：馬上換過去
    await tool(page, '#dataBtn');
    await page.click('#recordBtn');
    await tool(page, '#dataBtn');
    await page.waitForFunction(() => localStorage.getItem('workout') === 'pushup', null, { timeout: 10000 });
    assert.match((await said(page)).find(t => t.includes('下一個：')), /^下一個：伏地挺身 3 下，趴好就開始(。剛才平均 \d+ 分)?$/);
    assert.match(await cardText(page), /^第 2／2 項：伏地挺身 3 下/);
    // 做到一半按「結束」：做完的那一項已經存了，課表結束
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    const history = JSON.parse(await page.evaluate(() => localStorage.getItem('workoutHistory')));
    assert.deepEqual(history.map(h => [h.workout, h.count]), [['squat', 3]]);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('智慧課表：棒式撐到秒數就換下一項（不另外講「時間到」），撐到那時的算一次；弓箭步做到了課表完成', async () => {
    const lunges = n => Array.from({ length: n }, () => rep('lunge', { hold: 10, rest: 20 })).flat();
    // 趴好撐 10 秒（撐到 5 秒就換）→ 站好 1.5 秒 → 弓箭步 2 下
    const HOLD = script([hold('plank', 300), hold('lunge', 45), ...lunges(2), hold('lunge', 90)]);
    const { context, page } = await open(browser, HOLD);
    await context.addInitScript(`(() => { try {
      localStorage.setItem('workoutGoals', JSON.stringify({ plank: 5, lunge: 2 }));
      localStorage.setItem('planPicks', JSON.stringify(['plank', 'lunge']));
      localStorage.setItem('planWarm', '0');      // 暖身另外測（teach.test.mjs）
    } catch (e) {} })();`);
    await context.addInitScript(WATCH_HUD);
    await page.goto(site.base + 'index.html');
    await ready(page);
    assert.equal(await page.textContent('#planLine'), '棒式 5 秒 → 弓箭步 2 下');
    await page.click('#planStart');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    await page.waitForFunction(() => document.getElementById('activityTitle').textContent === '智慧課表', null, { timeout: 20000 });
    assert.equal(await cardText(page), '第 1／2 項：棒式 5 秒；做到了自動換弓箭步');
    assert.equal(await page.textContent('#hudRepsName'), '目標 0:05');
    await page.waitForFunction(() => localStorage.getItem('workout') === 'lunge', null, { timeout: 40000 });
    const mid = await said(page);
    assert.match(mid.find(t => t.includes('下一個：')), /^下一個：弓箭步 2 下，站好就開始(。剛才平均 \d+ 分)?$/);
    assert.equal(await cardText(page), '第 2／2 項：弓箭步 2 下，站好就開始', '還撐著，沒站起來');
    assert.ok(!mid.includes('時間到'), '課表換下一項時不另外講「時間到」：' + JSON.stringify(mid));
    assert.ok(mid.includes('1'), '最後幾秒照樣倒數：' + JSON.stringify(mid));
    await page.waitForFunction(() => /^課表完成/.test(document.getElementById('activityText').textContent), null, { timeout: 60000 });
    assert.match((await said(page)).find(t => t.includes('課表完成')), /^課表完成，一共 2 項(。剛才平均 \d+ 分)?$/);
    // 次數框：棒式撐到 5 秒就換（不停在 0:05、不標成做到目標），換成弓箭步從 0 開始（上一項的秒數不會寫回去）
    const all = await page.evaluate(() => window.__hud);
    const shown = id => all.filter(h => h[0] === id).map(h => h[1]).filter((t, i, list) => t !== list[i - 1]);
    assert.deepEqual(shown('lunge'), ['0', '1'], JSON.stringify(all));
    assert.ok(shown('plank').every(t => /^0:0[0-4]$/.test(t)), JSON.stringify(shown('plank')));
    assert.ok(all.every(h => h[2] === false), JSON.stringify(all));
    await page.waitForTimeout(800);
    await page.click('#stopBtn');
    await page.waitForFunction(() => !document.getElementById('summary').hidden, null, { timeout: 10000 });
    assert.equal(await page.textContent('#autoSummaryBox'), '這次做了 2 個動作（智慧課表）：棒式 1 次（最久 0:05） → 弓箭步 2 下（每個動作各存成一次運動，下面是最後一個）');
    const history = JSON.parse(await page.evaluate(() => localStorage.getItem('workoutHistory')));
    assert.deepEqual(history.map(h => [h.workout, h.count, Math.floor(h.best), h.goal]).map(r => (r[0] === 'plank' ? r : [r[0], r[1], r[3]])), [['plank', 1, 5, 5], ['lunge', 2, 2]]);
    assert.deepEqual(page.errors, []);
    await context.close();
});

// 模擬的人（tests/person.mjs）換動作：從地上爬起來、還沒聽到又多做一下深蹲，都不能算成弓箭步（js/analysis/plan-start.js）
//   弓箭步的目標是 2 下、只做 1 下：多數了就會變成「課表完成」
const at = place => ({ still: (sec, pose) => [sec, () => ({ pose, ...place })], move: (sec, a, b) => [sec, u => ({ pose: between(a, b, ease(u)), ...place })],
    act: (sec, pose) => [sec, u => ({ pose: pose(u), ...place })] });
const oneLunge = u => lunge({ u: hump(u), step: hump(u) }), oneSquat = u => squat({ knee: 174 - 92 * hump(u) });
const floor = at(lyingAt(3, 0)), stand = at({ x: 0, z: 3, yaw: 0 });
const CHANGES = [
    { name: '撐完棒式從地上爬起來', goals: { plank: 5, lunge: 2 }, script: [floor.still(6.2, plank()), floor.move(0.7, plank(), crouch()), floor.move(0.8, crouch(), squat()), floor.still(0.5, squat()),
        floor.act(2.4, oneLunge), floor.still(60, squat())] },
    { name: '多做一下深蹲', goals: { squat: 2, lunge: 2 }, script: [stand.still(3, squat()), ...[1, 2, 3].flatMap(() => [stand.act(2.4, oneSquat), stand.still(0.25, squat())]),
        stand.act(2.4, oneLunge), stand.still(60, squat())] }
];
// 模擬的手機是直的、假鏡頭是橫的：左右照比例縮，人的形狀不變（和 plank.test.mjs 一樣）
const squeeze = FRAME.w / FRAME.h * 480 / 640;
for (const { name, goals, script: list } of CHANGES) {
    test('智慧課表換到弓箭步：' + name + '不算一下，馬上做就數到', async () => {
        const frames = film(list, PHONES.椅子上).frames.map(f => f.landmarks.map(([x, ...rest]) => [0.5 + (x - 0.5) * squeeze, ...rest]));
        const { context, page } = await open(browser, frames);
        await context.addInitScript(`(() => { try {
          localStorage.setItem('workoutGoals', ${JSON.stringify(JSON.stringify(goals))});
          localStorage.setItem('planPicks', ${JSON.stringify(JSON.stringify(Object.keys(goals)))});
          localStorage.setItem('planWarm', '0');
        } catch (e) {} })();`);
        await context.addInitScript(WATCH_HUD);
        // 換過去以後次數框一直看得到（12/23 以前會不見約 0.4 秒又回來）
        await context.addInitScript(`document.addEventListener('DOMContentLoaded', () => {
          const box = document.getElementById('hudRepsBox'), hidden = window.__hidden = [];
          const look = () => { if (localStorage.getItem('workout') === 'lunge' && !box.checkVisibility({ visibilityProperty: true })) hidden.push(performance.now()); requestAnimationFrame(look); };
          requestAnimationFrame(look);
        });`);
        await page.goto(site.base + 'index.html');
        await ready(page);
        await page.click('#planStart');
        await page.waitForFunction(() => localStorage.getItem('workout') === 'lunge', null, { timeout: 40000 });
        await page.waitForFunction(() => document.getElementById('hudReps').textContent === '1', null, { timeout: 20000 });
        await page.waitForTimeout(1500);
        const all = await page.evaluate(() => window.__hud);
        assert.deepEqual(all.filter(h => h[0] === 'lunge').map(h => h[1]).filter((t, i, list) => t !== list[i - 1]), ['0', '1'], JSON.stringify(all));
        assert.equal(await cardText(page), '第 2／2 項：弓箭步 2 下；最後一項', '只做了一下，還沒完成');
        assert.deepEqual(await page.evaluate(() => window.__hidden), [], '次數框不能閃');
        assert.deepEqual(page.errors, []);
        await context.close();
    });
}

test('實測模式開著時不能開始課表（寫原因）；關掉就可以', async () => {
    const { context, page } = await open(browser, PLAN);
    await page.goto(site.base + 'index.html');
    await ready(page);
    // 什麼都沒設：先暖身，四個動作都做起步的量
    assert.equal(await page.textContent('#planLine'), '暖身 2 分鐘 → 深蹲 10 下 → 伏地挺身 8 下 → 棒式 20 秒 → 弓箭步 10 下');
    assert.equal(await page.isEnabled('#planStart'), true);
    assert.equal(await page.isHidden('#planHint'), true);
    await settings(page, () => page.click('#testToggle'));
    assert.equal(await page.isDisabled('#planStart'), true);
    assert.equal(await page.textContent('#planHint'), '實測模式開著時不能用課表（每一組由主持人選）');
    await settings(page, () => page.click('#testToggle'));
    assert.equal(await page.isEnabled('#planStart'), true);
    assert.equal(await page.isHidden('#planHint'), true);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('分享這次的結果：手機用系統的分享選單，內容和畫面上的一樣（只有文字）；不能分享時複製', async () => {
    const SQUAT = script([hold('squat', 60), ...squats(3), hold('squat', 60)]);
    const { context, page } = await open(browser, SQUAT, { width: 390, height: 844, mobile: true });
    await context.addInitScript(() => {
        navigator.share = async data => { (window.__shared = window.__shared || []).push(data); };
    });
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '3');
    assert.equal(await page.isVisible('#shareBtn'), true);
    // 按「分享」先看到成績圖卡（12/22，tests/browser/share.test.mjs），這裡測「只傳文字」
    await page.click('#shareBtn');
    await page.click('#shareWords');
    await page.waitForFunction(() => window.__shared && window.__shared.length === 1, null, { timeout: 5000 });
    assert.equal(await page.textContent('#shareState'), '已經送到分享選單');
    const shared = await page.evaluate(() => window.__shared[0]);
    assert.deepEqual(Object.keys(shared), ['text'], '只送文字');
    const lines = shared.text.split('\n');
    const s = await summary(page);
    assert.match(lines[0], /^AI 智慧運動分析系統｜\d+\/\d+ \d\d:\d\d$/);
    assert.deepEqual(lines.slice(1, 1 + s.lines.length), s.lines, '總結每一行和畫面上的一樣');
    assert.ok(lines.some(t => /^AI 評分/.test(t)), shared.text);
    assert.ok(lines.some(t => /^教練建議：/.test(t)), shared.text);
    assert.equal(lines[lines.length - 1], site.base);
    assert.ok(!shared.text.includes('這次做了'), '只做一個動作時沒有那一句');
    // 分享選單不能用（使用者關掉以外的錯誤）：改成複製到剪貼簿
    await page.evaluate(() => {
        navigator.share = async () => { throw new Error('not allowed'); };
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } });
    });
    await page.click('#shareWords');
    await page.waitForFunction(() => typeof window.__copied === 'string', null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => window.__copied), shared.text);
    assert.equal(await page.textContent('#shareState'), '已複製，可以貼到 LINE 或訊息裡');
    // 使用者自己關掉分享選單：不複製、不寫字
    await page.evaluate(() => {
        window.__copied = null;
        navigator.share = async () => { const e = new Error('cancel'); e.name = 'AbortError'; throw e; };
    });
    await page.click('#shareWords');
    await page.waitForFunction(() => document.getElementById('shareState').textContent === '', null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => window.__copied), null);
    await page.click('#shareClose');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.deepEqual(await violations(page, '#summary'), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});
