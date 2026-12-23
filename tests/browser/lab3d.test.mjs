// 3D 動作實驗室（12/1，js/ui/lab3d.js、js/ui/lab3d-view.js、js/analysis/motion3d.js）：重播分析頁，瀏覽器端到端，合成示範資料（不是真人）
//   視角按鈕（正面時人的左半身在畫面右邊）、拖曳、方向鍵、時間拉桿和曲線圖同步、播放、軌跡（第 4 下髖往下 2x 公分）
//   正面拍的檔案「前後」不列數字；沒有 3D 座標的檔案只寫說明；看不到人的那幾格；320 寬、axe-core
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, violations } from './harness.mjs';
import { makeDemoRecording } from '../../js/data/synth.js';

const ORANGE = [255, 159, 67], CYAN = [46, 211, 230], GOLD = [255, 200, 87];   // lab3d-view.js 的左半身、右半身、軌跡

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 畫布上左半身（橘）、右半身（青）、軌跡（金）各有幾個像素、平均在畫面左右哪裡（0～1），和整張圖的指紋（看有沒有換）
function labStats(page) {
    return page.evaluate(colors => {
        const canvas = document.getElementById('lab3d');
        const { width, height } = canvas;
        const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
        const near = (i, rgb) => Math.abs(data[i] - rgb[0]) < 24 && Math.abs(data[i + 1] - rgb[1]) < 24 && Math.abs(data[i + 2] - rgb[2]) < 24;
        const count = colors.map(() => [0, 0]);
        let hash = 0;
        for (let y = 0; y < height; y += 2) {
            for (let x = 0; x < width; x += 2) {
                const i = (y * width + x) * 4;
                if (data[i + 3] < 100) continue;
                colors.forEach((rgb, k) => { if (near(i, rgb)) { count[k][0]++; count[k][1] += x / width; } });
                hash = (hash * 31 + data[i] + 7 * data[i + 1] + 13 * data[i + 2] + x + 3 * y) % 1000000007;
            }
        }
        const [left, right, gold] = count;
        return { left: left[0], right: right[0], gold: gold[0], leftX: left[1] / Math.max(1, left[0]), rightX: right[1] / Math.max(1, right[0]), hash };
    }, [ORANGE, CYAN, GOLD]);
}
const pressed = page => page.$$eval('#labViews button', bs => bs.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent));
async function openDemo(page, which = 'demo') {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(site.base + 'replay.html?workout=squat&' + which);
    await page.waitForFunction(() => /已讀取/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    await page.waitForFunction(() => !document.getElementById('labBody').hidden);
}
// 時間拉桿拉到第 i 格（和使用者拉一樣，送 input 事件）
const seek = (page, i) => page.$eval('#labTime', (el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, i);

test('側面拍的深蹲：五個視角、正面時左半身在畫面右邊；拖曳、方向鍵；時間拉桿、播放和曲線圖同步；第 4 下的軌跡和移動距離', async () => {
    const { context, page } = await open(browser, []);
    await openDemo(page);
    assert.equal(await page.isVisible('#labNone'), false);
    assert.deepEqual(await page.$$eval('#labViews button', bs => bs.map(b => b.textContent)), ['斜前方', '正面', '側面', '上面', '鏡頭']);
    assert.deepEqual(await pressed(page), ['斜前方']);
    assert.match(await page.getAttribute('#lab3d', 'aria-label'), /從斜前方看/);
    const first = await labStats(page);
    assert.ok(first.left > 100 && first.right > 100, '畫出左右半身：' + JSON.stringify(first));

    // 正面：人面對你，他的左半身在你的右邊
    await page.click('#labViews button[data-view="front"]');
    assert.deepEqual(await pressed(page), ['正面']);
    assert.match(await page.getAttribute('#lab3d', 'aria-label'), /從正面看/);
    const front = await labStats(page);
    assert.ok(front.leftX > front.rightX + 0.02, '正面：左半身在畫面右邊 ' + JSON.stringify(front));
    // 鏡頭：和錄影一樣是側面（面向畫面右邊），右半身靠近鏡頭
    const hashes = new Set([first.hash, front.hash]);
    for (const view of ['side', 'top', 'camera']) {
        await page.click('#labViews button[data-view="' + view + '"]');
        hashes.add((await labStats(page)).hash);
    }
    assert.equal(hashes.size, 5, '五個視角畫出來都不一樣');

    // 拖曳：沒有按著的按鈕、說明改成自己轉的角度、畫面換了
    await page.locator('#lab3d').scrollIntoViewIfNeeded();
    const box = await page.locator('#lab3d').boundingBox();
    const before = (await labStats(page)).hash;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2 + 20, { steps: 5 });
    await page.mouse.up();
    assert.deepEqual(await pressed(page), []);
    assert.match(await page.getAttribute('#lab3d', 'aria-label'), /自己轉的角度/);
    const dragged = (await labStats(page)).hash;
    assert.notEqual(dragged, before);
    await page.focus('#lab3d');
    await page.keyboard.press('ArrowLeft');
    assert.notEqual((await labStats(page)).hash, dragged, '方向鍵也會轉');

    // 時間拉桿：拉到第 4 下的最低點（js/data/synth.js：開頭站 1.5 秒、每下 2.4 秒；第 4 下 8.7 秒開始往下、往下 1 秒：9.7 秒 = 第 291 格）
    await seek(page, 291);
    await page.waitForFunction(() => /^9\.70 秒（第 291 格）/.test(document.getElementById('readout').textContent));
    assert.equal(await page.textContent('#labClock'), '9.70 秒');
    assert.match(await page.textContent('#labReadout'), /^第 4 下 髖部（兩邊中間）移動：上下 4\d、前後 1\d 公分（左右是鏡頭前後的方向，AI 猜的深度不準，不列出）$/);
    assert.ok((await labStats(page)).gold > 20, '畫出軌跡');
    // 軌跡選單：不顯示 → 沒有金色、沒有那一句；被改成不在清單裡的值 → 改回原本的；換左膝
    await page.selectOption('#labTrack', 'none');
    assert.equal(await page.textContent('#labReadout'), '');
    assert.equal((await labStats(page)).gold, 0);
    await page.$eval('#labTrack', el => {
        const bad = document.createElement('option');
        bad.value = 'constructor';
        el.append(bad);
        el.value = 'constructor';
        el.dispatchEvent(new Event('change'));
    });
    assert.equal(await page.$eval('#labTrack', el => el.value), 'none');
    await page.selectOption('#labTrack', 'leftKnee');
    assert.match(await page.textContent('#labReadout'), /^第 4 下 左膝移動：上下 \d+、前後 \d+ 公分/);

    // 播放：這裡的按鈕和曲線圖旁邊的一起變；時間往前走
    await page.click('#labPlay');
    assert.deepEqual([await page.textContent('#labPlay'), await page.textContent('#playBtn')], ['❚❚ 暫停', '❚❚ 暫停']);
    await page.waitForTimeout(700);
    await page.click('#labPlay');
    assert.deepEqual([await page.textContent('#labPlay'), await page.textContent('#playBtn')], ['▶ 播放', '▶ 播放']);
    const played = Number(await page.$eval('#labTime', el => el.value));
    assert.ok(played > 300, '播放時時間往前走：' + played);
    // 點曲線圖：時間拉桿跟著（曲線圖在上面，先捲回來，滑鼠點的是畫面上的位置）
    await page.locator('#chart').scrollIntoViewIfNeeded();
    const chart = await page.locator('#chart').boundingBox();
    await page.mouse.click(chart.x + chart.width * 0.3, chart.y + chart.height / 2);
    // 畫面在下一格（requestAnimationFrame）才更新：等讀數換到前面、時間拉桿和讀數同一格
    await page.waitForFunction(() => {
        const m = /第 (\d+) 格/.exec(document.getElementById('readout').textContent);
        return !!m && Number(m[1]) < 200 && Number(document.getElementById('labTime').value) === Number(m[1]);
    }, null, { timeout: 5000 });
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('正面拍的深蹲：「前後」是 AI 猜的深度不列數字；沒有 3D 座標的檔案只寫說明；看不到人的那幾格', async () => {
    const { context, page } = await open(browser, []);
    await openDemo(page, 'demo');
    await page.click('#demoFront');
    await page.waitForFunction(() => /正面深蹲/.test(document.getElementById('loadStatus').textContent) && /已讀取/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    await page.waitForFunction(() => !document.getElementById('labBody').hidden);
    await seek(page, 291);
    await page.waitForFunction(() => document.getElementById('labClock').textContent === '9.70 秒');
    // 正面拍的深蹲 12/14 起也數次數（看屁股的高度）：軌跡是那一下；前後照樣不列數字（AI 猜的深度）
    assert.match(await page.textContent('#labReadout'), /^第 3 下 髖部（兩邊中間）移動：上下 \d+、左右 \d+ 公分（前後是鏡頭前後的方向，AI 猜的深度不準，不列出）$/);
    // 還沒開始做（第 15 格，0.5 秒）：不在任何一下裡，軌跡是前後 1.5 秒
    await seek(page, 15);
    await page.waitForFunction(() => document.getElementById('labClock').textContent === '0.50 秒');
    assert.match(await page.textContent('#labReadout'), /^這 3 秒 髖部（兩邊中間）移動：上下 \d+、左右 \d+ 公分（前後是鏡頭前後的方向，AI 猜的深度不準，不列出）$/);

    // 沒有 3D 座標（YOLO、舊的檔案）：卡片只寫說明
    const flat = makeDemoRecording({ yaw: 8 });
    flat.frames.forEach(f => { f.world = null; });
    await page.setInputFiles('#fileInput', { name: '沒有3D.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(flat)) });
    await page.waitForFunction(() => /沒有3D/.test(document.getElementById('loadStatus').textContent) && /已讀取/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    assert.equal(await page.isVisible('#labNone'), true);
    assert.equal(await page.isVisible('#labBody'), false);

    // 中間 1 秒看不到人：那幾格寫「這一格沒有 3D 座標」，之後照常
    const gaps = makeDemoRecording({ yaw: 8, gaps: [[3, 4]] });
    await page.setInputFiles('#fileInput', { name: '中間沒人.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(gaps)) });
    await page.waitForFunction(() => /中間沒人/.test(document.getElementById('loadStatus').textContent) && /已讀取/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    await page.waitForFunction(() => !document.getElementById('labBody').hidden);
    await seek(page, 105);
    await page.waitForFunction(() => document.getElementById('labClock').textContent === '3.50 秒');
    assert.equal(await page.textContent('#labReadout'), '這一格沒有 3D 座標');
    await seek(page, 291);
    await page.waitForFunction(() => /^第 \d 下 髖部/.test(document.getElementById('labReadout').textContent));
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('320 寬的手機：不超出、畫布高度跟著寬度、上下滑照樣捲動頁面；axe-core', async () => {
    const { context, page } = await open(browser, [], { width: 320, height: 640, mobile: true });
    await openDemo(page);
    const layout = await page.evaluate(() => {
        const card = document.getElementById('labCard'), canvas = document.getElementById('lab3d');
        return {
            page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            card: card.scrollWidth - card.clientWidth,
            height: canvas.clientHeight,
            touch: getComputedStyle(canvas).touchAction,
            buttons: [...document.querySelectorAll('#labViews button')].map(b => b.getBoundingClientRect().right <= card.getBoundingClientRect().right)
        };
    });
    assert.ok(layout.page <= 0 && layout.card <= 0, '不超出：' + JSON.stringify(layout));
    assert.equal(layout.height, 240);
    assert.equal(layout.touch, 'pan-y');
    assert.ok(layout.buttons.every(Boolean), '視角按鈕都在卡片裡');
    assert.ok((await labStats(page)).left > 30);
    assert.deepEqual(await violations(page, '#labCard'), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});
