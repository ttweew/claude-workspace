// 影子跟練（12/1，js/analysis/shadow.js、js/ui/shadow-view.js、js/ui/shadow-panel.js）：瀏覽器端到端，假的 MediaPipe、合成資料（示範動畫的火柴人）
//   照影子的節奏做深蹲：畫面上畫出影子（淡藍色的像素）、每一下的提示有「跟練 N 分」（90 分以上）、總結寫同步平均
//   面對手機也能跟（12/23）：不叫他側身、影子是正面的、每一下有「跟練」
//   不照節奏（兩倍速度）：分數低；關掉：沒有影子、沒有「跟練」那一行
//   示範視窗的開關、節奏選單（會記住）、自由模式收起來、棒式不能選節奏；320 寬、axe-core
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, violations } from './harness.mjs';
import { ghostAt, TEMPOS } from '../../js/analysis/shadow.js';
import { PHONES, shoot, squat } from '../person.mjs';

const stand = (id, frames) => ({ id, depth: 0, frames });
// 照標準節奏做 cycles 下：每一格的深度就是影子那一刻的深度（影子在你往下時從同一個深度一起開始，所以會一直對得上）
const follow = (id, cycles, tempo = TEMPOS.normal) => ({ id, depth: i => ghostAt(i / 30, tempo).depth, frames: Math.round(cycles * 30 * (tempo.down + tempo.hold + tempo.up + tempo.top)) });
const FOLLOW = script([stand('squat', 60), follow('squat', 4), stand('squat', 60)]);
// 兩倍速度（每一下 2.5 秒）做 8 下：影子一個節奏，你做了兩下
const FAST = script([stand('squat', 60), { id: 'squat', depth: i => ghostAt(i / 15, TEMPOS.normal).depth, frames: 8 * 75 }, stand('squat', 60)]);

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 打開網站之前先記下「跟著影子做」開著（或關著）、節奏
async function openWith(frames, { on = true, tempo = 'normal', ...view } = {}) {
    const { context, page } = await open(browser, frames, view);
    await context.addInitScript(([o, t]) => {
        try {
            localStorage.setItem('shadowOn', o ? '1' : '0');
            localStorage.setItem('shadowTempo', t);
        } catch (e) { /* 測試環境一定存得了 */ }
    }, [on, tempo]);
    return { context, page };
}

// 開鏡頭做深蹲；記下每一下的提示（2.5 秒就收起來）和畫面上影子顏色的像素有多少
async function startSquat(page) {
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    await page.evaluate(() => {
        const toast = document.getElementById('repToast');
        const seen = window.__repToasts = [];
        new MutationObserver(() => { if (!toast.hidden) seen.push(toast.textContent); }).observe(toast, { childList: true, subtree: true, characterData: true });
        // 影子的顏色（shadow-view.js 的 GHOST_COLOR：rgb(110, 215, 255) 半透明）：每 200 毫秒數一次畫布上有幾個這種顏色的像素，記最多的那次
        window.__ghostMax = 0;
        const overlay = document.getElementById('overlay');
        setInterval(() => {
            if (!overlay.width || !overlay.height) return;
            const data = overlay.getContext('2d').getImageData(0, 0, overlay.width, overlay.height).data;
            let n = 0;
            for (let i = 0; i < data.length; i += 16) {
                if (data[i + 3] > 40 && data[i] > 70 && data[i] < 150 && data[i + 1] > 180 && data[i + 1] < 240 && data[i + 2] > 230) n++;
            }
            window.__ghostMax = Math.max(window.__ghostMax, n);
        }, 200);
    });
}
const scoresOf = toasts => toasts.map(t => /跟練 (\d+) 分/.exec(t)).filter(Boolean).map(m => Number(m[1]));
async function finish(page) {
    await page.click('#stopBtn');
    await page.waitForFunction(() => !document.getElementById('summary').hidden, null, { timeout: 10000 });
    return page.evaluate(() => { const box = document.getElementById('shadowSummaryBox'); return box.hidden ? '' : box.textContent; });
}

test('照影子的節奏做深蹲 4 下：畫面上有影子、每一下「跟練」90 分以上、總結寫同步平均', async () => {
    const { context, page } = await openWith(FOLLOW);
    await startSquat(page);
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '4', null, { timeout: 60000 });
    await page.waitForTimeout(800);
    const toasts = await page.evaluate(() => window.__repToasts);
    const scores = scoresOf(toasts);
    assert.ok(scores.length >= 3, '每一下都有跟練分：' + JSON.stringify(toasts));
    assert.ok(scores.every(s => s >= 90), '照節奏做：' + scores);
    assert.ok(await page.evaluate(() => window.__ghostMax) > 50, '畫面上畫出影子');
    const line = await finish(page);
    // 照著做每一下都差不多：可能每一下都一樣（「每一下都是 99 分」）
    assert.match(line, /^影子跟練（標準節奏）：同步平均 (9\d|100) 分，(最好第 \d 下 \d+ 分、最差第 \d 下 \d+ 分|每一下都是 (9\d|100) 分)。$/, line);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('面對手機跟著做：不叫他側身，影子照他站著的樣子往下，每一下都有跟練分', async () => {
    // 模擬的人（3D 骨架＋鏡頭，person.mjs）站在 2.8 公尺外面對手機，先站 2 秒，再照標準節奏蹲 4 下
    const at = { x: 0, z: 2.8, yaw: 90 }, pose = v => shoot(squat({ knee: 176 - 92 * v }), at, PHONES.椅子上, { frame: { w: 640, h: 480 } });
    const frames = Array.from({ length: 60 + 4 * 150 + 90 }, (_, i) => {
        const lm = pose(i < 60 || i >= 660 ? 0 : ghostAt((i - 60) / 30, TEMPOS.normal).depth);
        return { id: 'squat', depth: 0, frames: 1, move: (p, k) => ({ ...p, x: lm[k][0], y: lm[k][1], z: 0, visibility: lm[k][3] }) };
    });
    const { context, page } = await openWith(script(frames));
    const says = [];
    await startSquat(page);
    await page.exposeFunction('__say', text => { if (text && !says.includes(text)) says.push(text); });
    await page.evaluate(() => { const el = document.querySelector('.pg-say'); new MutationObserver(() => window.__say(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); });
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '4', null, { timeout: 60000 });
    await page.waitForTimeout(500);
    const toasts = await page.evaluate(() => window.__repToasts), scores = scoresOf(toasts);
    assert.ok(scores.length >= 3 && scores.every(s => s >= 85), '面對手機：' + JSON.stringify(toasts));
    assert.ok(says.every(s => !s.includes('側身')), '不叫他側身：' + says);
    assert.ok(await page.evaluate(() => window.__ghostMax) > 50, '畫面上畫出影子');
    assert.match(await finish(page), /^影子跟練（標準節奏）：同步平均 (8[5-9]|9\d|100) 分/);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('不照節奏（兩倍速度）：同步分低；關掉影子：沒有影子、沒有「跟練」那一行、總結沒有那一句', async () => {
    const fast = await openWith(FAST);
    await startSquat(fast.page);
    await fast.page.waitForFunction(() => Number(document.getElementById('hudReps').textContent) >= 6, null, { timeout: 60000 });
    await fast.page.waitForTimeout(800);
    const scores = scoresOf(await fast.page.evaluate(() => window.__repToasts));
    assert.ok(scores.length >= 4, '有分數：' + scores);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    assert.ok(avg < 70, '兩倍速度平均 ' + avg + '：' + scores);
    const line = await finish(fast.page);
    assert.match(line, /^影子跟練（標準節奏）：同步平均 \d+ 分，最好第 \d+ 下 \d+ 分、最差第 \d+ 下 \d+ 分；大多做得比影子快很多。$/, line);
    assert.deepEqual(fast.page.errors, []);
    await fast.context.close();

    const off = await openWith(FOLLOW, { on: false });
    await startSquat(off.page);
    await off.page.waitForFunction(() => document.getElementById('hudReps').textContent === '3', null, { timeout: 60000 });
    const toasts = await off.page.evaluate(() => window.__repToasts);
    assert.ok(toasts.length >= 2 && scoresOf(toasts).length === 0, '關著：' + JSON.stringify(toasts));
    assert.equal(await off.page.evaluate(() => window.__ghostMax), 0, '沒有影子');
    assert.equal(await finish(off.page), '');
    assert.deepEqual(off.page.errors, []);
    await off.context.close();
});

test('示範視窗的開關和節奏：打開就有影子、選了會記住；自由模式收起來、棒式不能選節奏；320 寬不超出、axe-core', async () => {
    const { context, page } = await openWith(script([stand('squat', 600)]), { on: false, width: 320, height: 640, mobile: true });
    await startSquat(page);
    await page.click('#demoBtn');
    await page.waitForFunction(() => !document.getElementById('demoPanel').hidden);
    assert.equal(await page.isVisible('#shadowBox'), true);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#shadowTempo option')].map(o => o.value)), ['slow', 'normal', 'fast']);
    await page.check('#shadowToggle');
    await page.selectOption('#shadowTempo', 'slow');
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('shadowOn'), localStorage.getItem('shadowTempo')]), ['1', 'slow']);
    // 站著不動：影子停在站直（標準姿勢）照樣畫出來
    await page.waitForFunction(() => window.__ghostMax > 20, null, { timeout: 5000 });
    const overflow = await page.evaluate(() => {
        const panel = document.getElementById('demoPanel');
        return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, panel: panel.scrollWidth - panel.clientWidth };
    });
    assert.ok(overflow.page <= 0 && overflow.panel <= 0, '不超出：' + JSON.stringify(overflow));
    assert.deepEqual(await violations(page, '#demoPanel'), []);
    // 自由模式：沒有影子；棒式：有影子（一直線）、不能選節奏
    await page.click('.demo-tabs button[data-exercise="free"]');
    assert.equal(await page.isVisible('#shadowBox'), false);
    await page.click('.demo-tabs button[data-exercise="plank"]');
    assert.equal(await page.isVisible('#shadowBox'), true);
    assert.equal(await page.isDisabled('#shadowTempo'), true);
    assert.match(await page.textContent('#shadowNote'), /一直線/);
    // 選單的值被改成不在清單裡的：改回原本的
    await page.click('.demo-tabs button[data-exercise="squat"]');
    await page.evaluate(() => {
        const select = document.getElementById('shadowTempo');
        const bad = document.createElement('option');
        bad.value = 'constructor';
        select.append(bad);
        select.value = 'constructor';
        select.dispatchEvent(new Event('change'));
    });
    assert.equal(await page.evaluate(() => [document.getElementById('shadowTempo').value, localStorage.getItem('shadowTempo')].join()), 'slow,slow');
    assert.deepEqual(page.errors, []);
    await context.close();
});
