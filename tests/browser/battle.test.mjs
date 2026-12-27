// 雙人對戰（12/1，battle.html、js/pages/battle.js、js/analysis/battle.js）：瀏覽器端到端，假的 YOLO 一次給兩個人（harness.mjs 的 others.frames）
//   兩個人都是示範動畫的火柴人（合成，不是真人），縮小、一個站畫面左半邊、一個站右半邊；快的那位每下 1.5 秒、慢的 2.5 秒
//   等兩位站好（12/23：兩邊上角寫還差哪一步）→ 倒數 3、2、1 → 快的先做到 5 下贏（假鏡頭是鏡像的：畫面上快的那位在右邊）；兩位的骨架顏色；
//   比完舉起一隻手就再比一次，歸零、兩邊寫各贏幾場；比賽中螢幕保持亮著；還沒站好就不會開始，畫面和語音說差哪一步
//   比賽畫面佔滿整個視窗、後面的頁面不能點（12/23）；手機的「上一頁」是回到設定，不是離開這一頁
//   選單被改過的值改回預設；瀏覽器跑不了 YOLO 時說清楚；320 寬、axe-core
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, violations } from './harness.mjs';
import { demoLandmarks } from '../helpers.mjs';
import { P } from '../../js/skeleton/landmarks.js';

// 縮成 0.6 倍、腳底放在 (ox, 0.9)：再小就會請他們往前一點（framing.js 的 FAR）
const half = ox => p => ({ ...p, x: ox + (p.x - 0.1) * 0.6, y: 0.9 - (0.9 - p.y) * 0.6 });
const stand = (frames, ox) => ({ id: 'squat', depth: 0, frames, move: half(ox) });
// 右手舉過頭 3 秒（和 gesture.test.mjs 同一個姿勢，再縮成一半）
const base = demoLandmarks('squat', 0), nose = base[P.NOSE], shoulder = base[P.RIGHT_SHOULDER];
const raise = (p, k) => (k === P.RIGHT_WRIST ? { ...p, x: shoulder.x, y: nose.y - 0.15 } : k === P.RIGHT_ELBOW ? { ...p, x: shoulder.x, y: (shoulder.y + nose.y) / 2 - 0.05 } : p);
const handUp = ox => ({ id: 'squat', depth: 0, frames: 90, move: (p, k) => half(ox)(raise(p, k)) });
// 先站 14 秒（停下來 0.8 秒＋站好 1.5 秒＋倒數 3 秒；GitHub 的電腦慢，留寬一點：太早蹲下去會被當成偷跑），再做 n 下（每下 2 × halfFrames + rest 格）
const player = (ox, n, halfFrames, rest, after = []) => script([stand(420, ox), ...Array.from({ length: n }, () => rep('squat', { half: halfFrames, rest, move: half(ox) })).flat()
    .map(p => ({ ...p, move: half(ox) })), ...after, stand(900, ox)]);
const FAST = player(0.02, 6, 15, 15, [stand(90, 0.02), handUp(0.02)]);    // 畫面原本的左半邊：每下約 1.5 秒；做完 3 秒後舉手
// 右半邊：每下約 2.5 秒；第 1 下膝蓋只彎到 138°（底部停一下），太淺不算（12/27）
const shy = [[i => i / 20, 21], [() => 1, 10], [i => 1 - i / 20, 21]].map(([d, frames]) => ({ id: 'squat', depth: i => d(i) * 0.28, frames, move: half(0.52) }));
const SLOW = [...script([stand(420, 0.52), ...shy, stand(25, 0.52)]), ...player(0.52, 3, 25, 25).slice(420)];

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 兩位都站好了（兩邊上角都打勾）
const bothReady = page => page.waitForFunction(() => ['stateLeft', 'stateRight'].every(id => document.getElementById(id).textContent === '✓ 站好了'), null, { timeout: 60000 });
const stateOf = page => page.evaluate(() => document.getElementById('arena').dataset.state);

// 畫布上兩位的骨架顏色（js/pages/battle.js 的 COLORS：左橘、右藍）各有幾個像素
function colors(page) {
    return page.evaluate(() => {
        const c = document.getElementById('battleOverlay');
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        const near = (i, r, g, b) => Math.abs(d[i] - r) < 30 && Math.abs(d[i + 1] - g) < 30 && Math.abs(d[i + 2] - b) < 30 && d[i + 3] > 150;
        let orange = 0, blue = 0;
        for (let i = 0; i < d.length; i += 8) {
            if (near(i, 255, 159, 67)) orange++;
            else if (near(i, 76, 195, 255)) blue++;
        }
        return { orange, blue };
    });
}

test('兩個人比深蹲 5 下：站好、倒數、快的那位先到 5 下贏；骨架兩個顏色；舉手、按鈕都能再比一次', async () => {
    const { context, page } = await open(browser, FAST, { yoloOthers: [{ dx: 0, scale: 1, score: 0.9, frames: SLOW }] });
    // 螢幕常亮：記下現在有幾個沒還回去的
    await page.addInitScript(() => {
        window.__lock = 0;
        Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__lock++; return { released: false, release: async () => { window.__lock--; }, addEventListener() {} }; } } });
    });
    await page.goto(site.base + 'battle.html');
    assert.equal(await page.evaluate(() => window.__lock), 0);
    await page.selectOption('#battleTarget', '5');
    await page.click('#openBtn');
    await page.waitForFunction(() => !document.getElementById('arena').hidden, null, { timeout: 60000 });
    assert.equal(await page.isVisible('#setupCard'), false);
    assert.equal(await page.evaluate(() => window.__lock), 1, '比賽畫面開著，螢幕保持亮著');
    // 佔滿整個視窗；後面的頁面、導覽列不能點
    assert.deepEqual(await page.evaluate(() => {
        const r = document.getElementById('arena').getBoundingClientRect();
        return [r.left, r.top, r.width === innerWidth, r.height === innerHeight, document.getElementById('content').inert, document.querySelector('.site-nav').inert, document.activeElement.id];
    }), [0, 0, true, true, true, true, 'battleStop']);
    // 等兩位站好：兩邊上角寫狀態（還沒有次數）；骨架剛開始的幾格還在確認點（擋鬼點），等一下才畫出來
    await bothReady(page);
    await page.waitForFunction(() => {
        const c = document.getElementById('battleOverlay');
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let orange = 0;
        for (let i = 0; i < d.length; i += 8) if (d[i + 3] > 150 && Math.abs(d[i] - 255) < 30 && Math.abs(d[i + 1] - 159) < 30) orange++;
        return orange > 50;
    }, null, { timeout: 5000 });
    assert.deepEqual([await page.isVisible('#countLeft'), await page.isVisible('#arenaClock')], [false, false]);
    const drawn = await colors(page);
    assert.ok(drawn.orange > 50 && drawn.blue > 50, '兩位的骨架：' + JSON.stringify(drawn));
    // 整塊比賽畫面不能被翻過來（只有鏡頭畫面鏡像）：左邊的次數框在畫面左邊、字是正的
    // （置中用的位移可以有，左右翻轉的 scaleX(-1) 不行：matrix 的第一個數字是 -1）
    const transforms = await page.evaluate(() => ['arenaStage', 'countLeft', 'arenaBanner'].map(id => getComputedStyle(document.getElementById(id)).transform));
    assert.ok(transforms.every(t => t === 'none' || /^matrix\(1, /.test(t)), '沒有左右翻轉：' + transforms);
    const sides = await page.evaluate(() => [document.querySelector('.arena-left').getBoundingClientRect().left, document.querySelector('.arena-right').getBoundingClientRect().left]);
    assert.ok(sides[0] < sides[1], '左邊的框在左邊：' + sides);
    // 倒數、開始
    await page.waitForFunction(() => document.getElementById('arenaBanner').textContent === '3', null, { timeout: 10000 });
    await page.waitForFunction(() => /^開始！/.test(document.getElementById('arenaStatus').textContent), null, { timeout: 10000 });
    assert.equal(await stateOf(page), 'racing');
    assert.equal(await page.textContent('#arenaGoal'), '先到 5 下');
    assert.deepEqual([await page.isVisible('#stateLeft'), await page.isVisible('#countLeft'), await page.isVisible('#arenaClock')], [false, true, true]);
    // 假鏡頭是鏡像的（像照鏡子）：原本畫面左半邊那位（快的）在畫面上是右邊
    const mirrored = await page.evaluate(() => document.getElementById('arenaStage').classList.contains('flip-video'));
    const [fast, slow] = mirrored ? ['右邊', '左邊'] : ['左邊', '右邊'];
    // 慢的那位第 1 下太淺：他那邊寫「太淺，沒有算」、講一次；快的那位沒有
    const [missed, fine] = mirrored ? ['#missLeft', '#missRight'] : ['#missRight', '#missLeft'];
    await page.waitForSelector(missed, { state: 'visible', timeout: 30000 });
    assert.deepEqual([await page.isVisible(fine), await page.textContent(mirrored ? '#countLeft' : '#countRight')], [false, '0']);
    await page.waitForFunction(() => !document.getElementById('againBtn').hidden, null, { timeout: 60000 });
    assert.deepEqual([await page.isVisible(missed), await page.evaluate(() => window.__said.filter(t => t.includes('沒有算')))], [false, [slow + '太淺，沒有算']]);
    const result = await page.textContent('#arenaStatus');
    assert.match(result, new RegExp('^' + fast + '贏！5 下用了 \\d+\\.\\d 秒；' + slow + '做了 [1-4] 下$'), result);
    assert.equal(await page.textContent('#arenaBanner'), fast + '贏！');
    // 中間上面的時間停在做完的那一刻，和結果那一句一樣；結果也唸出來
    assert.equal(await page.textContent('#arenaClock'), result.match(/用了 (\d+\.\d 秒)/)[1]);
    assert.ok((await page.evaluate(() => window.__said)).some(s => s.startsWith(fast + '贏！')), '唸出誰贏');
    assert.equal(await page.isVisible('#againHint'), true);
    const ids = mirrored ? ['#countRight', '#countLeft'] : ['#countLeft', '#countRight'];
    assert.equal(await page.textContent(ids[0]), '5');
    assert.ok(Number(await page.textContent(ids[1])) < 5);
    // 做完的那位進度條滿了、框起來，另一位退到後面
    assert.equal(await page.$eval(mirrored ? '#barRight' : '#barLeft', el => el.style.width), '100%');
    const [won, lost] = mirrored ? ['Right', 'Left'] : ['Left', 'Right'];
    assert.deepEqual([await page.$eval('#side' + won, el => el.className.split(' ').pop()), await page.$eval('#side' + lost, el => el.className.split(' ').pop())], ['winner', 'loser']);
    // 站在原地舉起一隻手 2 秒：再比一次，歸零、重新等兩位站好，兩邊寫各贏幾場
    await page.waitForFunction(() => document.getElementById('arena').dataset.state === 'waiting', null, { timeout: 20000 });
    assert.deepEqual([await page.textContent('#countLeft'), await page.textContent('#countRight'), await page.textContent('#arenaBanner')], ['0', '0', '']);
    assert.deepEqual([await page.isVisible('#againBtn'), await page.isVisible('#againHint'), await page.isVisible('#stateLeft'), await page.isVisible('#arenaClock')], [false, false, true, false]);
    assert.deepEqual([await page.textContent('#wins' + won), await page.textContent('#wins' + lost)], ['贏 1 場', '贏 0 場']);
    assert.deepEqual(await page.$$eval('.arena-side', els => els.map(el => /winner|loser/.test(el.className))), [false, false]);
    // 手機的「上一頁」：關鏡頭、回到設定，還在這一頁；螢幕可以自己關了
    await page.evaluate(() => history.back());
    await page.waitForFunction(() => document.getElementById('arena').hidden, null, { timeout: 5000 });
    assert.ok(page.url().endsWith('battle.html'), page.url());
    assert.equal(await page.evaluate(() => window.__lock), 0);
    assert.equal(await page.isVisible('#setupCard'), true);
    assert.deepEqual(await page.evaluate(() => [document.getElementById('content').inert, document.querySelector('.site-nav').inert, document.activeElement.id]), [false, false, 'openBtn']);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('還沒站好就不會開始：畫面寫還差哪一步，也用講的', async () => {
    // 一位站好；另一位太近，腳在畫面下面
    const near = (p, k) => ({ ...half(0.52)(p, k), y: 0.9 - (0.9 - p.y) * 0.6 + 0.2 });
    const { context, page } = await open(browser, script([stand(1500, 0.02)]), { yoloOthers: [{ dx: 0, scale: 1, score: 0.9, frames: script([{ id: 'squat', depth: 0, frames: 1500, move: near }]) }] });
    await page.goto(site.base + 'battle.html');
    await page.click('#openBtn');
    await page.waitForFunction(() => !document.getElementById('arena').hidden, null, { timeout: 60000 });
    const mirrored = await page.evaluate(() => document.getElementById('arenaStage').classList.contains('flip-video'));
    const [ok, bad, name] = mirrored ? ['#stateRight', '#stateLeft', '左邊'] : ['#stateLeft', '#stateRight', '右邊'];
    await page.waitForFunction(([a, b]) => document.querySelector(a).textContent === '✓ 站好了' && document.querySelector(b).textContent === '往後退，拍到腳', [ok, bad], { timeout: 20000 });
    await page.waitForFunction(s => window.__said.includes(s), name + '，往後退，拍到腳', { timeout: 10000 });
    await page.waitForTimeout(3000);
    assert.deepEqual([await stateOf(page), await page.textContent('#arenaBanner'), await page.textContent('#arenaStatus')], ['waiting', '', '左邊、右邊各一位，都側身站好不動就開始'], '沒有開始倒數');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('選單被改成不在清單裡的值：改回預設；瀏覽器跑不了 YOLO：說清楚、不開鏡頭', async () => {
    const { context, page } = await open(browser, FAST, { yoloOthers: [{ dx: 0, scale: 1, score: 0.9, frames: SLOW }] });
    await page.goto(site.base + 'battle.html');
    await page.$eval('#battleTarget', el => {
        const bad = document.createElement('option');
        bad.value = 'constructor';
        el.append(bad);
        el.value = 'constructor';
    });
    await page.click('#openBtn');
    await page.waitForFunction(() => !document.getElementById('arena').hidden, null, { timeout: 60000 });
    assert.equal(await page.$eval('#battleTarget', el => el.value), '10');
    await page.click('#battleStop');
    assert.deepEqual(page.errors, []);
    await context.close();

    const old = await open(browser, FAST);
    await old.context.addInitScript(() => { delete window.OffscreenCanvas; });
    await old.page.goto(site.base + 'battle.html');
    await old.page.click('#openBtn');
    assert.match(await old.page.textContent('#loadStatus'), /跑不了 YOLO/);
    assert.equal(await old.page.isVisible('#arena'), false);
    assert.deepEqual(old.page.errors, []);
    await old.context.close();
});

test('320 寬的手機：設定和比賽畫面都不超出；axe-core', async () => {
    const { context, page } = await open(browser, FAST, { width: 320, height: 640, mobile: true, yoloOthers: [{ dx: 0, scale: 1, score: 0.9, frames: SLOW }] });
    await page.goto(site.base + 'battle.html');
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(await overflow() <= 0);
    assert.deepEqual(await violations(page), []);
    await page.click('#openBtn');
    await bothReady(page);
    assert.ok(await overflow() <= 0);
    assert.deepEqual(await violations(page, '#arena'), []);
    // 直拿、橫拿，比完、兩位都兩位數、連續比好幾場（字最多的時候）：每一塊都在畫面裡，彼此不疊在一起
    await page.click('#battleStop');
    for (const [width, height] of [[320, 640], [390, 844], [568, 320], [844, 390], [1280, 720]]) {
        await page.setViewportSize({ width, height });
        const bad = await page.evaluate(() => {
            const $ = id => document.getElementById(id);
            $('arena').hidden = false;
            $('arena').dataset.state = 'done';
            for (const [id, text] of [['countLeft', '13'], ['countRight', '20'], ['winsLeft', '贏 1 場'], ['winsRight', '贏 2 場'], ['arenaClock', '115.8 秒'], ['arenaGoal', '先到 20 下'],
                ['arenaStatus', '右邊贏！20 下用了 115.8 秒；左邊做了 13 下'], ['arenaBanner', '右邊贏！']]) $(id).textContent = text;
            for (const id of ['stateLeft', 'stateRight']) $(id).hidden = true;
            for (const id of ['countLeft', 'countRight', 'winsLeft', 'winsRight', 'arenaTop', 'arenaBanner', 'againBtn', 'againHint']) $(id).hidden = false;
            $('arenaBanner').className = 'arena-banner win right';
            const boxes = ['#sideLeft', '#sideRight', '#arenaTop', '#arenaBanner', '.arena-foot'].map(s => [s, document.querySelector(s).getBoundingClientRect()]);
            const out = boxes.filter(([, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map(([s]) => s + ' 超出');
            boxes.forEach(([s, a], i) => boxes.slice(i + 1).forEach(([q, b]) => {
                if (Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)) out.push(s + ' 疊到 ' + q);
            }));
            return out;
        });
        assert.deepEqual(bad, [], width + '×' + height);
    }
    assert.deepEqual(page.errors, []);
    await context.close();
});
