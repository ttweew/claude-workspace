// 雙人對戰（12/1，battle.html、js/pages/battle.js、js/analysis/battle.js）：瀏覽器端到端，假的 YOLO 一次給兩個人（harness.mjs 的 others.frames）
//   兩個人都是示範動畫的火柴人（合成，不是真人），縮成一半、一個站畫面左半邊、一個站右半邊；快的那位每下 1.5 秒、慢的 2.5 秒
//   等兩位站好 → 倒數 3、2、1 → 快的先做到 5 下贏（假鏡頭是鏡像的：畫面上快的那位在右邊）；兩位的骨架顏色；再比一次歸零
//   選單被改過的值改回預設；瀏覽器跑不了 YOLO 時說清楚；320 寬、axe-core
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, violations } from './harness.mjs';

// 縮成一半、腳底放在 (ox, 0.9)
const half = ox => p => ({ ...p, x: ox + (p.x - 0.1) * 0.5, y: 0.9 - (0.9 - p.y) * 0.5 });
const stand = (frames, ox) => ({ id: 'squat', depth: 0, frames, move: half(ox) });
// 先站 6 秒（到齊 1.5 秒＋倒數 3 秒），再做 n 下（每下 2 × halfFrames + rest 格）
const player = (ox, n, halfFrames, rest) => script([stand(180, ox), ...Array.from({ length: n }, () => rep('squat', { half: halfFrames, rest, move: half(ox) })).flat()
    .map(p => ({ ...p, move: half(ox) })), stand(600, ox)]);
const FAST = player(0.02, 6, 15, 15);    // 畫面原本的左半邊：每下約 1.5 秒
const SLOW = player(0.52, 4, 25, 25);    // 右半邊：每下約 2.5 秒

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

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

test('兩個人比深蹲 5 下：到齊、倒數、快的那位先到 5 下贏；骨架兩個顏色；再比一次歸零', async () => {
    const { context, page } = await open(browser, FAST, { yoloOthers: [{ dx: 0, scale: 1, score: 0.9, frames: SLOW }] });
    await page.goto(site.base + 'battle.html');
    await page.selectOption('#battleTarget', '5');
    await page.click('#openBtn');
    await page.waitForFunction(() => !document.getElementById('arena').hidden, null, { timeout: 60000 });
    assert.equal(await page.isVisible('#setupCard'), false);
    // 等兩位站好：畫面下方寫誰到了；骨架剛開始的幾格還在確認點（擋鬼點），等一下才畫出來
    await page.waitForFunction(() => /左邊 ✓.*右邊 ✓/.test(document.getElementById('arenaBanner').textContent), null, { timeout: 20000 });
    await page.waitForFunction(() => {
        const c = document.getElementById('battleOverlay');
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let orange = 0;
        for (let i = 0; i < d.length; i += 8) if (d[i + 3] > 150 && Math.abs(d[i] - 255) < 30 && Math.abs(d[i + 1] - 159) < 30) orange++;
        return orange > 50;
    }, null, { timeout: 5000 });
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
    await page.waitForFunction(() => /開始/.test(document.getElementById('arenaStatus').textContent), null, { timeout: 10000 });
    // 假鏡頭是鏡像的（像照鏡子）：原本畫面左半邊那位（快的）在畫面上是右邊
    const mirrored = await page.evaluate(() => document.getElementById('arenaStage').classList.contains('flip-video'));
    const [fast, slow] = mirrored ? ['右邊', '左邊'] : ['左邊', '右邊'];
    await page.waitForFunction(() => !document.getElementById('againBtn').hidden, null, { timeout: 60000 });
    const result = await page.textContent('#arenaStatus');
    assert.match(result, new RegExp('^' + fast + '贏！5 下用了 \\d+\\.\\d 秒；' + slow + '做了 [1-4] 下$'), result);
    assert.equal(await page.textContent('#arenaBanner'), fast + '贏！');
    const ids = mirrored ? ['#countRight', '#countLeft'] : ['#countLeft', '#countRight'];
    assert.equal(await page.textContent(ids[0]), '5');
    assert.ok(Number(await page.textContent(ids[1])) < 5);
    // 做完的那位進度條滿了
    assert.equal(await page.$eval(mirrored ? '#barRight' : '#barLeft', el => el.style.width), '100%');
    // 再比一次：歸零、重新等兩位站好
    await page.click('#againBtn');
    assert.deepEqual([await page.textContent('#countLeft'), await page.textContent('#countRight')], ['0', '0']);
    assert.equal(await page.isVisible('#againBtn'), false);
    await page.waitForFunction(() => /等兩位都站好/.test(document.getElementById('arenaBanner').textContent), null, { timeout: 5000 });
    // 結束：關鏡頭、回到設定
    await page.click('#stopBtn');
    assert.equal(await page.isVisible('#setupCard'), true);
    assert.equal(await page.isVisible('#arena'), false);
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
    await page.click('#stopBtn');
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
    await page.waitForFunction(() => /左邊 ✓.*右邊 ✓/.test(document.getElementById('arenaBanner').textContent), null, { timeout: 60000 });
    assert.ok(await overflow() <= 0);
    const sides = await page.evaluate(() => {
        const stage = document.getElementById('arenaStage').getBoundingClientRect();
        return ['.arena-left', '.arena-right'].map(s => {
            const r = document.querySelector(s).getBoundingClientRect();
            return r.left >= stage.left && r.right <= stage.right;
        });
    });
    assert.deepEqual(sides, [true, true]);
    assert.deepEqual(await violations(page, '#arena'), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});
