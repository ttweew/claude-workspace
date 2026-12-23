// 棒式（12/23）：面對手機撐 6 秒 → 趴平在地上休息 → 轉成側面撐 6 秒 → 趴平（瀏覽器端到端，假的 AI，模擬的人 tests/person.mjs）
//   以前面對手機不計時；側面撐完趴下來休息，時間會一直跑
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, workout, summary, closeCard } from './harness.mjs';
import { FRONT_HOLD_TEXT } from '../../js/analysis/front-count.js';
import { PLANK_CONFIG } from '../../js/analysis/workouts.js';
import { between, film, flat, FRAME, lyingAt, PHONES, plank } from '../person.mjs';

const facing = lyingAt(3.2, 90), side = lyingAt(3.2, 0);
const still = (sec, pose, at) => [sec, () => ({ pose, ...at })], move = (a, b, at) => [0.6, u => ({ pose: between(a, b, u), ...at })];
const SCRIPT = [
    still(2, flat(), facing), move(flat(), plank(), facing), still(6, plank(), facing), move(plank(), flat(), facing), still(5.5, flat(), facing),
    still(2, flat(), side), move(flat(), plank(), side), still(6, plank(), side), move(plank(), flat(), side), still(60, flat(), side)
];
// 模擬的手機是直的（480×640），假鏡頭是橫的（640×480）：上下一樣，左右照比例縮，人的形狀不變
const squeeze = FRAME.w / FRAME.h * 480 / 640;
const FRAMES = film(SCRIPT, PHONES.椅子上, { workout: 'plank' }).frames.map(f => f.landmarks.map(([x, ...rest]) => [0.5 + (x - 0.5) * squeeze, ...rest]));

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('棒式：面對手機只計時（藍色的圈、不說做對），趴平在地上時間要停；轉成側面再撐一次照常判斷', async () => {
    const { context, page } = await open(browser, FRAMES);
    // 每一次數字、圈、狀態列變了就記一筆：{ 秒數, 圈的字, 圈的顏色, 數字是不是綠色, 狀態列, 看得到嗎 }
    await context.addInitScript(() => {
        const seen = window.__seen = [];
        document.addEventListener('DOMContentLoaded', () => {
            const box = document.getElementById('hudRepsBox'), status = document.getElementById('poseStatus'), text = id => document.getElementById(id).textContent;
            const note = () => {
                const row = [text('hudReps'), text('hudDepth'), box.dataset.tone || '', box.classList.contains('holding'), status.textContent, box.checkVisibility({ visibilityProperty: true })];
                if (JSON.stringify(row) !== JSON.stringify(seen.at(-1))) seen.push(row);
            };
            for (const el of [box, status]) new MutationObserver(note).observe(el, { childList: true, characterData: true, subtree: true, attributes: true });
        });
    });
    await workout(page, site.base, 'plank', () => window.__toasts.length === 2);
    assert.deepEqual(page.errors, []);
    const toasts = await page.evaluate(() => window.__toasts), texts = toasts.map(t => t.text), seen = await page.evaluate(() => window.__seen);
    assert.match(texts[0], new RegExp('^第 1 次 · 撐了 0:0[67] · ' + FRONT_HOLD_TEXT + '$'));
    assert.match(texts[1], /^第 2 次 · 撐了 0:0[67]$/);
    assert.deepEqual(toasts.map(t => !!t.ai), [false, true], '面對手機的那一次 AI 沒判');
    // 面對手機計時的時候：說明寫只計時，數字不變綠；側面的時候變綠
    const front = seen.filter(r => r[4] === PLANK_CONFIG.frontInfo && r[0] !== '0:00');
    assert.ok(front.length && front.every(r => !r[3]), JSON.stringify(front.slice(0, 3)));
    // 面對手機時髖、膝的角度都量不到：角度那幾格收起來，時間要留著（12/23 截圖才發現整塊一起不見）
    assert.ok(front.every(r => r[5]), '面對手機時看得到時間：' + JSON.stringify(front.find(r => !r[5])));
    assert.ok(seen.some(r => r[3] && r[1] === '撐住'), '側面：綠色');
    // 趴平：圈下面寫「撐起來」
    assert.ok(seen.some(r => r[1] === '撐起來'), JSON.stringify([...new Set(seen.map(r => r[1]))]));
    const said = await page.evaluate(() => window.__said);
    assert.ok(said.some(s => /^撐了 [67] 秒$/.test(s)), said.join('｜'));
    const s = await summary(page);
    assert.match(s.lines[0], /^棒式 2 次，最久 0:0[67]，總共 0:1[234]；面對手機只計時的 1 次$/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory') || '[]').slice(-1)[0] || null);
    assert.deepEqual([saved.workout, saved.count, saved.front, saved.clean], ['plank', 2, 1, 1]);
    await closeCard(page).catch(() => {});
    await context.close();
});
