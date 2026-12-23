// 重播分析：打開檔案第一眼就是做了幾下、對不對（12/23，第二輪打磨 7）
//   選檔案後自動捲到結果；成績和首頁同一張（數字一樣由 consistency.test.mjs 檢查）；點長條換一下，曲線圖跟著跳；點表格的一列捲到曲線；
//   沒選動作、沒數到時寫原因；手機上的數字表不會擠成直的；每一列都打開時 axe-core 0 個問題
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, violations } from './harness.mjs';
import { syntheticSet } from '../synthetic-sets.mjs';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

const heel = syntheticSet('K', 'squat', 'heel', 3);   // 深蹲 5 下，每一下都腳跟離地
async function load(page, set) {
    await page.setInputFiles('#fileInput', { name: set.name, mimeType: 'application/json', buffer: Buffer.from(set.text) });
    await page.waitForFunction(() => /^已讀取/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
}
const settled = page => page.waitForFunction(() => new Promise(done => { const y = scrollY; setTimeout(() => done(y === scrollY), 250); }), null, { timeout: 10000 });
// 慢慢捲過去的：等它捲到，等不到才算錯。只等「0.25 秒沒動」不夠：電腦很忙時 0.25 秒內還沒開始捲（12/23 整套一起跑時錯過一次，量過網頁每次都會捲到）
const scrolled = (page, there, message) => page.waitForFunction(there, null, { timeout: 8000 }).catch(() => assert.fail(message)).then(() => settled(page));
const time = page => page.evaluate(() => parseFloat(document.getElementById('readout').textContent));

test('選了檔案就看到成績：自動捲到結果、圓環和下次先改哪一件事；點長條、點表格的一列，曲線跟著跳到那一下', async () => {
    const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
    await page.goto(site.base + 'replay.html');
    await load(page, heel);
    await scrolled(page, () => Math.abs(document.getElementById('squatCard').getBoundingClientRect().top) < 100, '沒有自動捲到結果');
    const first = await page.evaluate(() => {
        const box = id => document.getElementById(id).getBoundingClientRect();
        return { top: box('squatCard').top, ring: box('rsRing').bottom, height: innerHeight, big: document.getElementById('rsCount').textContent, fix: document.getElementById('rsFixTitle').textContent,
            legend: document.getElementById('rsLegend').textContent, order: [...document.querySelectorAll('#result > section')].filter(s => !s.hidden).map(s => s.querySelector('h2').textContent.trim()) };
    });
    assert.ok(Math.abs(first.top) < 100 && first.ring < first.height, '第一眼看得到整個圓環：' + JSON.stringify(first));
    assert.deepEqual([first.big, first.fix, first.legend], ['5', '腳跟踩穩', '再改一點 5 下']);
    assert.equal(first.order[0], '動作分析');
    assert.equal(first.order.at(-1), '匯出');
    // 每一下的時間（表格）：點第 3 條長條、點第 5 列，曲線圖都跳到那一下的最低點
    const spans = await page.$$eval('#squatTable tbody tr', trs => trs.map(tr => tr.cells[1].textContent.match(/[\d.]+/g).map(Number)));
    // 曲線圖下一格才重畫：等它跳過去，等不到再寫現在停在幾秒（馬上看的話，慢的電腦上還是舊的）
    const inside = async k => {
        await page.waitForFunction(([a, b]) => { const t = parseFloat(document.getElementById('readout').textContent); return t >= a && t <= b; }, spans[k], { timeout: 5000 })
            .catch(async () => assert.fail('第 ' + (k + 1) + ' 下：停在 ' + await time(page) + ' 秒，不在 ' + spans[k] + ' 裡'));
    };
    // 一開始就先選好分數最差的那一下，曲線圖還在開頭：點它也要跳過去；再點別下、再點回來都對
    const worst = await page.$$eval('#repPick .rp-bar input', els => els.findIndex(el => el.checked));
    assert.ok(await time(page) < spans[0][0], '一開始在開頭');
    for (const k of [worst, (worst + 1) % 5, worst]) {
        await page.locator('#repPick .rp-bar').nth(k).click();
        assert.ok((await page.textContent('#repPick .rp-now')).startsWith('第 ' + (k + 1) + ' 下'));
        await inside(k);
    }
    await page.locator('#squatTable tbody tr').nth(4).click();
    await scrolled(page, () => { const r = document.getElementById('chart').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, '點表格的一列：曲線沒有捲到看得到的地方');
    await inside(4);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('手機上的數字表一格一行，不會擠成直的；詳細分析全部打開時不超出畫面、axe-core 0 個問題', async () => {
    const { context, page } = await open(browser, [], { width: 320, height: 640, mobile: true });
    await page.goto(site.base + 'replay.html');
    // 真的實測檔名很長、中間沒有可以換行的地方（GitHub 的字型比較寬，才發現會把整頁撐寬）
    await load(page, { ...heel, name: 'test_K_squat_heel_20261223_061530_long_name.json' });
    const wrapped = await page.evaluate(() => [...document.querySelectorAll('#squatTable th, #squatTable td, #stats th, #stats td')].filter(cell => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        return new Set([...range.getClientRects()].map(r => Math.round(r.top))).size > 1;
    }).map(cell => cell.textContent));
    assert.deepEqual(wrapped, []);
    const rows = await page.$$eval('#analysisRows > details', list => list.filter(d => !d.hidden).map(d => { d.open = true; return [d.querySelector('summary > span').textContent, d.querySelector('.rs-val').textContent]; }));
    assert.deepEqual(rows.map(r => r[0]), ['怎麼練', '這次的數字', '每一下的圖表', '節奏', '身體晃動', 'AI 怎麼判的']);
    assert.ok(rows.every(r => r[1].length > 0 && r[1].length <= 10), '右邊是短短的結果：' + JSON.stringify(rows));
    await page.waitForTimeout(200);
    // 打開之後圖照那一列的寬度重畫（收著的時候量不到寬度）
    const fit = await page.evaluate(() => { const box = document.getElementById('repChart'), svg = box.querySelector('svg'); return Math.abs(svg.getBoundingClientRect().width - box.clientWidth) < 2; });
    assert.ok(fit, '每一下的圖和那一列一樣寬');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('棒式：最久撐幾秒、沒有長條；沒選動作的檔案寫要先選，選了就有成績；一下都沒數到寫原因', async () => {
    const { context, page } = await open(browser, [], { width: 1280, height: 800 });
    await page.goto(site.base + 'replay.html');
    await load(page, syntheticSet('K', 'plank', 'good', 3));
    assert.match(await page.textContent('#rsCount'), /^0:\d\d$/);
    assert.equal(await page.isVisible('#repPick'), false);
    // 沒有選動作
    const free = JSON.parse(heel.text);
    delete free.meta.test;
    free.meta.workout = 'free';
    await load(page, { name: 'free.json', text: JSON.stringify(free) });
    await page.waitForFunction(() => /free\.json/.test(document.getElementById('loadStatus').textContent));
    assert.match(await page.textContent('#squatEmpty'), /沒有選動作/);
    for (const id of ['#scoreTop', '#repPick', '#analysisRows']) assert.equal(await page.isVisible(id), false, id);
    await page.selectOption('#workoutPick', 'squat');
    await page.waitForFunction(() => !document.getElementById('scoreTop').hidden, null, { timeout: 60000 });
    assert.equal(await page.isVisible('#squatEmpty'), false);
    assert.equal(await page.textContent('#rsCount'), '5');
    // 用伏地挺身算：站著的人一下都數不到
    await page.selectOption('#workoutPick', 'pushup');
    await page.waitForFunction(() => document.getElementById('scoreTop').hidden, null, { timeout: 60000 });
    assert.match(await page.textContent('#squatEmpty'), /^沒有偵測到完整的伏地挺身/);
    assert.deepEqual(page.errors, []);
    await context.close();
});
