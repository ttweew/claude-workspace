// 正對手機的深蹲看膝蓋（12/24，瀏覽器端到端，假的 AI，模擬的人 tests/person.mjs）：2 下正常、3 下故意往內夾
//   蹲下去時的紅字、每一下的提示、講的話、面對手機時不寫錯的角度、成績單（圓環、下次先改、每一下的膝蓋、正面的骨架）、紀錄、錄製檔拿去重播分析一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, workout, summary, violations } from './harness.mjs';
import { film, FRAME, hump, PHONES, squat } from '../person.mjs';
import { KNEE_INFO } from '../../js/analysis/front-count.js';

const far = { x: 0, z: 2.6, yaw: 90 }, still = sec => [sec, () => ({ pose: squat(), ...far })];
const rep = cave => [[2.6, u => { const v = hump(u); return { pose: squat({ knee: 174 - 112 * v, cave: cave * v }), ...far }; }], still(0.4)];
const SHOT = film([still(2.5), ...[0, 0, 0.07, 0.08, 0.06].flatMap(rep), still(60)], PHONES.桌上, { workout: 'squat' });
// 假鏡頭是 640×480、模擬的手機是直拿的：左右縮成一樣的比例，人才不會變胖
const squeeze = FRAME.w / FRAME.h * 480 / 640;
const FRAMES = SHOT.frames.map(f => f.landmarks.map(([x, ...rest]) => [0.5 + (x - 0.5) * squeeze, ...rest]));

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('面對手機深蹲：內夾的當下跳紅字、做完一下寫出來、連續兩下才講；成績單畫每一下的膝蓋和正面的骨架', async () => {
    const { context, page } = await open(browser, FRAMES, { width: 390, height: 844, mobile: true });
    await context.addInitScript(() => {
        const seen = window.__seen = { red: [], status: new Set(), angles: new Set() };
        document.addEventListener('DOMContentLoaded', () => {
            const at = id => document.getElementById(id);
            new MutationObserver(() => { if (!at('formTip').hidden && at('formTipText').textContent) seen.red.push([at('hudReps').textContent, at('formTipText').textContent, at('formWhy').textContent]); })
                .observe(at('formTip'), { attributes: true, childList: true, characterData: true, subtree: true });
            new MutationObserver(() => seen.status.add(at('poseStatus').textContent)).observe(at('poseStatus'), { childList: true, characterData: true, subtree: true });
            // 數到第 1 下以後，兩側的角度、關節旁的標籤都不能有數字
            setInterval(() => { if (at('hudReps').textContent !== '0') for (const e of document.querySelectorAll('#hud .hud-side .metric-value:not(#hudReps), #labels *')) if (e.checkVisibility({ visibilityProperty: true }) && /\d/.test(e.textContent)) seen.angles.add(e.textContent); }, 100);
        });
    });
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '5');
    assert.deepEqual(page.errors, []);
    const { toasts, said, seen } = await page.evaluate(() => ({ toasts: window.__toasts, said: window.__said, seen: { ...window.__seen, status: [...window.__seen.status], angles: [...window.__seen.angles] } }));
    assert.deepEqual(toasts.map(t => t.text), ['第 1 下 · 膝蓋沒有內夾', '第 2 下 · 膝蓋沒有內夾', '第 3 下 · 膝蓋內夾', '第 4 下 · 膝蓋內夾', '第 5 下 · 膝蓋內夾']);
    // 紅字：蹲第 3 下時（次數還是 2）才出現，前兩下沒有；說出窄多少
    assert.ok(seen.red.length && seen.red.every(([n]) => Number(n) >= 2), JSON.stringify(seen.red));
    assert.ok(seen.red.every(([, text, why]) => text === '膝蓋往內夾了，往腳尖的方向打開' && /^兩膝比兩腳窄 \d+%，超過 15% 算膝蓋內夾$/.test(why)), JSON.stringify(seen.red));
    assert.ok(seen.status.includes(KNEE_INFO), seen.status.join('｜'));
    assert.deepEqual(seen.angles, [], '面對手機時不寫關節角度');
    // 講的話：第 3 下是第一次，不講；第 4 下連續第二次才講
    const reps = said.filter(s => /^\d+ 下/.test(s));
    assert.deepEqual(reps, ['1 下', '2 下', '3 下', '4 下，膝蓋往外打開', '5 下'], said.join('｜'));
    // 成績單
    const card = await page.evaluate(() => {
        const box = document.getElementById('repPick'), text = s => document.querySelector(s)?.textContent.trim();
        return { legend: text('.rs-legend') || '', fix: document.getElementById('summary').textContent, title: text('.rp-title'), line: text('.rp-line span'), bars: [...box.querySelectorAll('.rp-bar')].map(b => b.className), now: text('.rp-now'), note: text('.rp-note'),
            red: box.querySelectorAll('.rp-wrong').length, you: box.querySelectorAll('.rp-you').length, std: box.querySelectorAll('.rp-std').length };
    });
    assert.ok(card.legend.includes('再改一點 3 下') && card.legend.includes('膝蓋沒有內夾 2 下'), card.legend);
    assert.ok(card.fix.includes('膝蓋往外打開') && card.fix.includes('第 3、4、5 下：膝蓋往內夾了'), card.fix.slice(0, 200));
    assert.deepEqual([card.title, card.line], ['每一下的膝蓋', '以下是\n內夾']);
    assert.deepEqual(card.bars, ['rp-bar front', 'rp-bar front', 'rp-bar close wrong', 'rp-bar close wrong', 'rp-bar close wrong']);
    assert.match(card.now, /^第 4 下，膝蓋內夾$/, '先選膝蓋最窄的那一下');
    assert.match(card.note, /^兩膝的距離是兩腳的 \d+%。膝蓋往內夾了/);
    assert.deepEqual([card.red, card.you, card.std], [1, 1, 1]);
    assert.deepEqual(await violations(page, '#summary'), []);
    // 點第 1 下：骨架換掉、沒有紅線
    await page.click('.rp-bar:nth-child(1)');
    assert.match(await page.textContent('.rp-now'), /^第 1 下，膝蓋沒有內夾$/);
    assert.equal(await page.evaluate(() => document.querySelectorAll('#repPick .rp-wrong').length), 0);
    const s = await summary(page);
    assert.deepEqual([s.lines[0], s.lines[2]], ['深蹲 5 下：面對手機的 5 下只看膝蓋', '要注意：膝蓋內夾 3 下']);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory') || '[]').slice(-1)[0] || null);
    assert.deepEqual([saved.count, saved.front, saved.knees, saved.errors, saved.marks], [5, 5, 5, { cave: 3 }, 'kkccc']);
    await context.close();
});

test('重播分析：同一段錄影算出一樣的結果；表格寫看了膝蓋、窄多少', async () => {
    const { context, page } = await open(browser, []);
    await page.goto(site.base + 'replay.html?workout=squat');
    const short = { ...SHOT, frames: SHOT.frames.filter(f => f.t < 19000) };
    await page.setInputFiles('#fileInput', { name: 'knees.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(short)) });
    await page.waitForFunction(() => !document.getElementById('squatCard').hidden && document.getElementById('squatTable').rows.length > 1, null, { timeout: 60000 });
    assert.match(await page.textContent('#squatSummary'), /^深蹲 5 下：面對手機的 5 下只看膝蓋。.*要注意：膝蓋內夾 3 下/);
    assert.match(await page.textContent('#squatNote'), /正對手機時看屁股的高度數次數、看膝蓋有沒有往內夾/);
    const rows = await page.evaluate(() => [...document.querySelectorAll('#squatTable tbody tr')].map(tr => [...tr.children].map(td => td.textContent)));
    assert.deepEqual(rows.map(r => r[3]), ['膝蓋沒有內夾', '膝蓋沒有內夾', '只看膝蓋', '只看膝蓋', '只看膝蓋']);
    assert.ok(rows.slice(2).every(r => r.some(c => /^膝蓋內夾.*\d+%/.test(c))), JSON.stringify(rows[2]));
    assert.equal(await page.textContent('#repPick .rp-title'), '每一下的膝蓋');
    assert.deepEqual(page.errors, []);
    await context.close();
});
