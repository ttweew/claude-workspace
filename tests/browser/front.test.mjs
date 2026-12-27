// 正面也數（12/14 深蹲、弓箭步；12/22 伏地挺身、走到定位再做）：深蹲側面 2 下、轉身面對手機 3 下（瀏覽器端到端，假的 AI，合成的火柴人）
//   次數、每一下的提示、講的話、狀態列的說明、總結、每一下的表格、AI 判斷那一句、重播分析的表
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, openRow, script, rep, violations, workout, summary } from './harness.mjs';
import { FRONT_INFO, FRONT_REP_TEXT, KNEE_INFO, KNEES_OK_TEXT } from '../../js/analysis/front-count.js';
import { makeDemoRecording } from '../../js/data/synth.js';
import { TIRED_WORDS } from '../../js/analysis/fatigue.js';
import { film, hump, PHONES, squat } from '../person.mjs';

// yaw 1：身體轉向鏡頭（tests/helpers.mjs 的 demoLandmarks，網站判成正面）
const stand = (frames, yaw = 0) => ({ id: 'squat', depth: 0, frames, yaw });
const SQUAT = script([
    stand(60), ...rep('squat'), ...rep('squat'),
    stand(45, 1), ...rep('squat', { yaw: 1 }), ...rep('squat', { yaw: 1 }), ...rep('squat', { yaw: 1 }), stand(60, 1)
]);

// 伏地挺身：面對手機 3 下，再轉成側面 3 下；側面撐起來手肘只到約 138°（示範動畫的 0.2，伸直要 140°）就接著往下，累了的人常常這樣
//   12/26 以前是 0.25（133°）：肩膀只掉 22%，剛好在門檻（20%）邊上，電腦慢到每秒 10 格時 40 次有 34 次少數一兩下；0.2 每一次都對
const wave = (i, n) => (1 - Math.cos(2 * Math.PI * i / n)) / 2;
const press = (from, frames) => ({ id: 'pushup', depth: i => from + (1 - from) * wave(i, frames), frames });
const PUSHUP = script([
    { id: 'pushup', depth: 0, frames: 75, yaw: 1 }, ...Array.from({ length: 3 }, () => ({ ...press(0, 48), yaw: 1 })), { id: 'pushup', depth: 0, frames: 30, yaw: 1 },
    { id: 'pushup', depth: 0.2, frames: 40 }, ...Array.from({ length: 3 }, () => press(0.2, 48)), { id: 'pushup', depth: 0.2, frames: 60 }
]);

// 按了「開始」從手機旁邊走到定位再做（12/22）：人在畫面上從 1 倍縮到 0.6 倍，再面對手機做 3 下弓箭步
const zoom = k => lm => lm.map(p => ({ ...p, x: 0.5 + (p.x - 0.5) * k, y: 0.5 + (p.y - 0.5) * k }));
const far = { yaw: 1, edit: zoom(0.6) };
const WALK = script([
    { id: 'lunge', depth: 0, frames: 45, yaw: 1 }, { id: 'lunge', depth: 0, frames: 60, yaw: 1, edit: (lm, i) => zoom(1 - 0.4 * i / 60)(lm) }, { id: 'lunge', depth: 0, frames: 20, ...far },
    ...rep('lunge', far), ...rep('lunge', far), ...rep('lunge', far), { id: 'lunge', depth: 0, frames: 45, ...far }
]);

// 面對手機做到累（12/27）：前 6 下一樣，後 3 下蹲得比較淺、每一下之前多停 2 秒
const SHALLOW = { id: 'squat', depth: i => 0.62 * wave(i, 48), frames: 48, yaw: 1 };
const TIRED = script([stand(60, 1), ...Array.from({ length: 6 }, () => rep('squat', { yaw: 1, half: 24, rest: 15 })).flat(), ...Array.from({ length: 3 }, () => [stand(75, 1), SHALLOW]).flat(), stand(45, 1)]);

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('深蹲：側面 2 下、正面 3 下都數到；正面的只看膝蓋，沒有深度（提示、講的話、總結、表格、AI 都分開寫）', async () => {
    const { context, page } = await open(browser, SQUAT);
    // 狀態列出現過的字（正面時寫「正對手機看膝蓋，側身看蹲多深」，不是要使用者調整的黃色橫幅）
    await context.addInitScript(() => {
        const seen = window.__status = [];
        document.addEventListener('DOMContentLoaded', () => {
            const el = document.getElementById('poseStatus');
            new MutationObserver(() => seen.push([el.textContent, el.dataset.kind || ''])).observe(el, { childList: true, characterData: true, subtree: true, attributes: true });
        });
    });
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '5');
    assert.deepEqual(page.errors, []);
    // 每一下的提示：前 2 下有角度、深度；後 3 下寫膝蓋沒有內夾（12/24 以前寫「只數次數」）、沒有 AI 那一行
    const toasts = await page.evaluate(() => window.__toasts);
    const texts = toasts.map(t => t.text);
    assert.equal(texts.length, 5, texts.join('｜'));
    texts.slice(0, 2).forEach((t, i) => assert.match(t, new RegExp('^第 ' + (i + 1) + ' 下 · (蹲到位|再低 \\d+°)'), t));
    assert.deepEqual(texts.slice(2), [3, 4, 5].map(n => '第 ' + n + ' 下 · ' + KNEES_OK_TEXT));
    assert.ok(toasts.slice(0, 2).every(t => t.ai), '側面數的有 AI 判斷');
    assert.ok(toasts.slice(2).every(t => t.ai === null), '正面數的 AI 沒判斷');
    // 講的話：第 5 下是正面數的，只說「5 下」，不說「很好」
    const said = await page.evaluate(() => window.__said);
    assert.ok(said.includes('5 下'), said.join('｜'));
    assert.ok(!said.some(s => s.startsWith('5 下，')), said.join('｜'));
    // 狀態列：正面時寫說明（不是警告）
    const status = await page.evaluate(() => window.__status);
    assert.ok(status.some(([text, kind]) => text === KNEE_INFO && kind === ''), JSON.stringify(status.slice(-5)));
    // 總結：正面數的另外寫；每一下的表格只有側面數的 2 下（沒有角度的畫不出來）
    const s = await summary(page);
    assert.match(s.lines[0], /^深蹲 5 下：到位 \d+、再低一點 \d+、太淺 \d+；面對手機的 3 下只看膝蓋$/);
    assert.equal(s.rows.length, 2);
    assert.match(s.ai, /；看不清楚姿勢的 3 下沒判斷/);
    // 運動紀錄：存下來的有 front，看得懂（validSession）
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory') || '[]').slice(-1)[0] || null);
    assert.deepEqual([saved.workout, saved.count, saved.front, saved.good + saved.close + saved.shallow], ['squat', 5, 3, 2]);
    await context.close();
});

// 12/22 以前站直的高度記最近 20 秒：走遠以後永遠「還沒站直」，前 20 秒一下都數不到
test('弓箭步（12/22）：按了開始從手機旁邊走到定位，面對手機做 3 下，第一下就數得到；走過去的時候不算', async () => {
    const { context, page } = await open(browser, WALK);
    await workout(page, site.base, 'lunge', () => document.getElementById('hudReps').textContent === '3');
    assert.deepEqual(page.errors, []);
    const texts = await page.evaluate(() => window.__toasts.map(t => t.text));
    assert.deepEqual(texts, [1, 2, 3].map(n => '第 ' + n + ' 下 · ' + FRONT_REP_TEXT));
    const s = await summary(page);
    assert.match(s.lines[0], /^弓箭步 3 下/);
    await context.close();
});

test('伏地挺身（12/22）：面對手機做也數得到（只數次數，不再叫他趴下、側身）；側面手肘沒伸直就接著做，照樣數、有深度', async () => {
    const { context, page } = await open(browser, PUSHUP);
    await context.addInitScript(() => {
        const seen = window.__status = [];
        document.addEventListener('DOMContentLoaded', () => {
            const el = document.getElementById('poseStatus');
            new MutationObserver(() => seen.push([el.textContent, el.dataset.kind || '', document.getElementById('hudReps').textContent])).observe(el, { childList: true, characterData: true, subtree: true, attributes: true });
        });
    });
    await workout(page, site.base, 'pushup', () => document.getElementById('hudReps').textContent === '6');
    assert.deepEqual(page.errors, []);
    const toasts = await page.evaluate(() => window.__toasts);
    assert.deepEqual(toasts.slice(0, 3).map(t => t.text), [1, 2, 3].map(n => '第 ' + n + ' 下 · ' + FRONT_REP_TEXT));
    toasts.slice(3).forEach((t, i) => assert.match(t.text, new RegExp('^第 ' + (i + 4) + ' 下 · 手肘 (8|9)\\d° 到位'), t.text));
    assert.ok(toasts.slice(3).every(t => t.ai), '側面的有 AI 判斷');
    // 數到第一下之後，狀態列不會叫他趴下、也不會用警告叫他側身
    const status = await page.evaluate(() => window.__status);
    assert.ok(status.some(([text, kind]) => text === FRONT_INFO && kind === ''), JSON.stringify(status.slice(0, 6)));
    assert.ok(!status.some(([text, , n]) => Number(n) >= 1 && /趴下|請側身/.test(text)), JSON.stringify(status.filter(([text]) => /趴下|請側身/.test(text))));
    const s = await summary(page);
    assert.match(s.lines[0], /^伏地挺身 6 下：到位 3、再低一點 0、太淺 0；只數次數的 3 下$/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory') || '[]').slice(-1)[0] || null);
    assert.deepEqual([saved.workout, saved.count, saved.front, saved.good], ['pushup', 6, 3, 3]);
    await context.close();
});

test('重播分析：正面拍的深蹲（示範資料，拍攝角度 85°）：表格沒有角度、寫膝蓋沒有內夾，AI 沒判；說明寫正對手機看得到什麼', async () => {
    const rec = makeDemoRecording({ yaw: 85 });
    const { context, page } = await open(browser, []);
    await page.goto(site.base + 'replay.html?workout=squat');
    await page.setInputFiles('#fileInput', { name: 'front_squat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(rec)) });
    await page.waitForFunction(() => !document.getElementById('squatCard').hidden && document.getElementById('squatTable').rows.length > 1, null, { timeout: 60000 });
    assert.match(await page.textContent('#squatSummary'), /^深蹲 4 下：面對手機的 4 下只看膝蓋。/);
    assert.match(await page.textContent('#squatNote'), /正對手機時看屁股的高度數次數、看膝蓋有沒有往內夾，沒有角度/);
    const rows = await page.evaluate(() => [...document.querySelectorAll('#squatTable tbody tr')].map(tr => [...tr.children].map(td => td.textContent)));
    assert.equal(rows.length, 4);
    for (const r of rows) {
        assert.deepEqual([r[2], r[3]], ['—', KNEES_OK_TEXT]);
        assert.deepEqual(r.slice(-2), ['—', '—'], 'AI 評分、AI 判斷都沒有');
    }
    assert.equal(await page.evaluate(() => document.getElementById('aiBox').hidden), true, '全部是正面數的：沒有 AI 判斷那一句');
    assert.deepEqual(page.errors, []);
    await context.close();
});

// 12/27 以前面對手機做的整組都沒有疲勞分析（沒有角度就不比）
test('面對手機做到累：運動中提醒一次「越來越淺了」，成績單的疲勞分析寫往下多少、隔幾秒做一下；重播分析一樣有', async () => {
    const { context, page } = await open(browser, TIRED, { width: 390, height: 844, mobile: true });
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '9');
    const said = await page.evaluate(() => window.__said.filter(t => t.includes('越來越淺了')));
    assert.equal(said.length, 1, TIRED_WORDS.shallower + '：' + JSON.stringify(said));
    assert.match(await page.$eval('#rowFatigue summary', e => e.textContent), /越隔越久/);
    await openRow(page, 'rowFatigue');
    const lines = await page.$$eval('#fatigueBox li', l => l.map(e => e.textContent));
    assert.match(await page.$eval('#fatigueBox .fatigue-line', e => e.textContent), /^疲勞分析：後段（第 7～9 下）比前段（第 1～3 下）.*越隔越久（[\d.]+ 秒做一下 → [\d.]+ 秒）、變淺 \d+%，可能累了$/);
    assert.ok(lines.some(t => /^隔幾秒做一下：[\d.]+ 秒 → [\d.]+ 秒（久 \d+%）可能累了$/.test(t)), lines.join('｜'));
    assert.ok(lines.some(t => /^往下多少（腿長的）：\d+% → \d+%（淺 \d+%）可能累了$/.test(t)), lines.join('｜'));
    assert.ok(!lines.some(t => /最低的角度/.test(t)), '面對手機沒有角度，不寫');
    assert.deepEqual(await violations(page, '#summary'), []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);

    const at = knee => ({ pose: squat({ knee }), x: 0, z: 2.6, yaw: 90 }), one = (knee, wait) => [[wait, () => at(176)], [2, u => at(176 - (176 - knee) * hump(u))]];
    const rec = film([[1.5, () => at(176)], ...Array.from({ length: 6 }, () => one(80, 0.6)).flat(), ...Array.from({ length: 3 }, () => one(112, 2.4)).flat(), [1, () => at(176)]], PHONES.桌上, { fps: 15, seed: 41, workout: 'squat' });
    await page.goto(site.base + 'replay.html');
    await page.setInputFiles('#fileInput', { name: 'pose_squat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(rec)) });
    await page.waitForFunction(() => !document.getElementById('fatigueBox').hidden, null, { timeout: 30000 });
    assert.match(await page.$eval('#fatigueBox .fatigue-line', e => e.textContent), /越隔越久.*變淺 \d+%，可能累了$/);
    assert.deepEqual(page.errors, []);
    await context.close();
});
