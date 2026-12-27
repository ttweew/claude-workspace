// 試用問卷頁（survey.html，12/27，瀏覽器端到端）：打開問卷 → 開新分頁真的做 5 下深蹲 → 回來寫「看到了」→ 沒答完不能傳、捲到第一個
//   → 答到一半重新整理答案還在 → 傳給主持人 → 換下一位全部清掉 → 主持人貼上，馬上看得到平均
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, open, rep, script, serve, violations, workout } from './harness.mjs';
import { ASKS, SUS, readSurveys, surveyLines, surveySummary, surveyText } from '../../js/data/survey.js';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});
const SQUATS = script([{ id: 'squat', depth: 0, frames: 60 }, ...[1, 2, 3, 4, 5].flatMap(() => rep('squat', { rest: 30 }))]);
const text = (page, id) => page.$eval('#' + id, e => e.textContent.trim());
const pick = (page, set, n) => page.click('#' + set + ' label:nth-child(' + n + ')');
const left = page => page.$$eval('fieldset.left', l => l.map(f => f.id));
const back = page => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const scrolls = page => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);

test('自己用一次 → 回來填 → 傳出去；沒答完會說還有幾題、捲到第一個；換下一位全部清掉', async () => {
    const { context, page } = await open(browser, SQUATS, { width: 390, height: 844, mobile: true });
    await context.addInitScript(() => { navigator.share = async d => { (window.__shared = window.__shared || []).push(d); }; });
    await page.goto(site.base + 'survey.html');
    assert.match(await text(page, 'didNote'), /^做完回到這一頁/);
    assert.equal(await page.$$eval('#form fieldset', l => l.length), ASKS.length + SUS.length);

    // 按「打開網站」開新的分頁（問卷留著），真的做 5 下深蹲
    const [site2] = await Promise.all([context.waitForEvent('page'), page.click('.survey-go')]);
    await site2.waitForLoadState();
    assert.equal(new URL(site2.url()).pathname, '/');
    await workout(site2, site.base, 'squat', () => document.getElementById('hudReps').textContent === '5');
    await site2.close();
    await back(page);
    assert.equal(await text(page, 'didNote'), '看到了：你剛才做了深蹲 5 下。接著回答下面的問題');

    // 一題都沒答就按傳送：不傳，說還有幾題，游標放在第一題
    await page.click('#sendBtn');
    assert.equal(await text(page, 'sendStatus'), '還有 14 題沒答，已經幫你捲到第一個');
    assert.equal((await left(page)).length, 14);
    assert.equal(await page.evaluate(() => document.activeElement.name), 'ask-done');
    assert.equal(await page.evaluate(() => (window.__shared || []).length), 0);
    assert.deepEqual(await violations(page), []);

    await pick(page, 'ask-done', 1);
    await pick(page, 'ask-next', 1);
    const answers = [4, 2, 5, 1, 4, 2, 5, 1, 4];
    for (const [i, v] of answers.entries()) await pick(page, 'sus-' + i, v);
    await page.fill('#noteInput', '字太小\n看不清楚');
    assert.deepEqual(await left(page), ['sus-9', 'ask-train', 'ask-before'], '答了的就不再寫還沒答');

    // 重新整理（手機把分頁收掉再打開）：答過的都在
    await page.reload();
    assert.deepEqual(await page.$$eval('#susList input:checked', l => l.map(i => Number(i.value))), answers);
    assert.equal(await page.inputValue('#noteInput'), '字太小\n看不清楚');
    await page.click('#sendBtn');
    assert.equal(await text(page, 'sendStatus'), '還有 3 題沒答，已經幫你捲到第一個');
    // 鍵盤也選得到
    assert.equal(await page.evaluate(() => document.activeElement.name), 'sus-9');
    await page.keyboard.press('ArrowRight');
    await pick(page, 'ask-train', 2);
    await pick(page, 'ask-before', 1);
    await page.click('.survey-peek summary');
    const shown = await text(page, 'preview');
    await page.click('#sendBtn');
    const shared = await page.evaluate(() => window.__shared);
    assert.deepEqual(shared, [{ text: shown }], '傳出去的就是「看看會傳出去什麼」寫的，沒有別的');
    const { people, bad } = readSurveys(shown);
    assert.equal(bad, 0);
    assert.deepEqual(people[0].sus, [...answers, 2]);
    assert.equal(people[0].did, '深蹲 5 下');
    assert.equal(people[0].note, '字太小 看不清楚');
    assert.notEqual(people[0].phone, '不明');
    assert.deepEqual(await violations(page), []);

    // 傳完手機把分頁關掉、下一位再打開（12/27）：不能看到上一位的答案、用同一個編號（主持人會以為是同一個人重傳，上一位就不見了）
    const code = () => page.evaluate(() => JSON.parse(localStorage.getItem('surveyDraft')).code);
    assert.equal(await page.isHidden('#lastRow'), true);
    await page.reload();
    assert.equal(await page.$$eval('#form input:checked', l => l.length), 0);
    assert.notEqual(await code(), people[0].code);
    assert.match(await text(page, 'didNote'), /^做完回到這一頁/, '上一位做的深蹲不算他的');
    assert.equal(await page.isHidden('#nextBtn'), true);
    assert.equal(await page.isVisible('#lastRow'), true);
    assert.deepEqual(await violations(page), []);
    assert.equal(await scrolls(page), false);
    // 剛才沒傳成功：再傳一次，一模一樣
    await page.click('#againBtn');
    assert.deepEqual(await page.evaluate(() => window.__shared), [{ text: shown }]);
    assert.equal(await text(page, 'againStatus'), '已經送到分享選單');
    // 沒有重新整理：按「換下一位填」也一樣，答案、剛才做的都清掉，編號換新的
    await page.evaluate(v => localStorage.setItem('surveyDraft', v), JSON.stringify({ code: people[0].code, since: 0, asks: people[0].asks, sus: people[0].sus, note: '' }));
    await page.reload();
    assert.equal(await page.isHidden('#nextBtn'), true, '還沒傳過的：答案都在，沒有「換下一位」');
    assert.equal(await page.$$eval('#form input:checked', l => l.length), 14);
    await page.click('#sendBtn');
    await page.click('#nextBtn');
    assert.equal(await page.$$eval('#form input:checked', l => l.length), 0);
    assert.equal(await page.inputValue('#noteInput'), '');
    assert.match(await text(page, 'didNote'), /^做完回到這一頁/, '上一位做的深蹲不算他的');
    assert.equal(await page.isHidden('#nextBtn'), true);
    assert.notEqual(await code(), people[0].code);
    assert.equal(await scrolls(page), false);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('分享選單自己關掉：不算傳了；不能分享的瀏覽器改成複製。手機裡存的答案被改壞：當作沒答，頁面照樣開', async () => {
    const { context, page } = await open(browser, [], { width: 320, height: 640, mobile: true });
    await context.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } }));
    const full = { code: 'K7Q2', since: 0, asks: Object.fromEntries(ASKS.map(a => [a.id, a.options[0]])), sus: Array(10).fill(3), note: '' };
    await page.goto(site.base + 'survey.html');
    for (const broken of ['{', '5', '[]', JSON.stringify({ ...full, code: '<b>' }), JSON.stringify({ code: 'K7Q2', sus: 'constructor', asks: { done: 'x', __proto__: 1 }, note: {} }), JSON.stringify({ ...full, sus: Array(10).fill('3'), asks: 7 })]) {
        await page.evaluate(v => localStorage.setItem('surveyDraft', v), broken);
        await page.reload();
        assert.equal(await page.$$eval('#form fieldset', l => l.length), 14, broken);
        assert.equal(await page.$$eval('#susList input:checked', l => l.length), 0, broken);
    }
    // 「傳過了」那幾格被改壞：當作還沒傳，答案留著
    for (const odd of [{ sent: 5, last: {} }, { sent: '<b>', last: '別的字' }, { sent: '', sentAt: 'x', last: null }]) {
        await page.evaluate(v => localStorage.setItem('surveyDraft', v), JSON.stringify({ ...full, ...odd }));
        await page.reload();
        assert.deepEqual([await page.$$eval('#form input:checked', l => l.length), await page.isHidden('#lastRow'), await page.isHidden('#nextBtn')], [14, true, true], JSON.stringify(odd));
    }
    await page.evaluate(v => localStorage.setItem('surveyDraft', v), JSON.stringify(full));
    await page.reload();
    await page.evaluate(() => { navigator.share = async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); }; });
    await page.click('#sendBtn');
    assert.equal(await text(page, 'sendStatus'), '');
    assert.equal(await page.isHidden('#nextBtn'), true);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('surveyDraft')).sent), '', '重新整理答案還要在');
    await page.evaluate(() => { navigator.share = undefined; });
    await page.click('#sendBtn');
    assert.equal(await text(page, 'sendStatus'), '已複製，可以貼到 LINE 或訊息裡');
    assert.match(await page.evaluate(() => window.__copied), /^【試用問卷】 K7Q2\n好不好用：3 3 3 3 3 3 3 3 3 3\n/);
    assert.equal(await page.isVisible('#nextBtn'), true);
    // 最小的手機：不會左右捲，每一格都按得到（44 以上）
    assert.equal(await scrolls(page), false);
    assert.deepEqual(await page.$$eval('.survey-row label', l => l.filter(b => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 40 || r.right > innerWidth; }).length), 0);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('主持人：QR code、LINE 用的連結；貼上大家的結果，畫面上的數字和算的一樣', async () => {
    const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
    await context.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } }));
    await page.goto(site.base + 'survey.html');
    await page.click('#hostCard > summary');
    // 掃得到：黑的在白底上，寬度 200 以上
    const qr = await page.$eval('.survey-qr', e => ({ w: e.getBoundingClientRect().width, bg: getComputedStyle(e).backgroundColor, ink: getComputedStyle(e.firstElementChild).fill }));
    assert.ok(qr.w >= 200);
    assert.deepEqual([qr.bg, qr.ink], ['rgb(255, 255, 255)', 'rgb(0, 0, 0)']);
    await page.click('#linkBtn');
    assert.equal(await page.evaluate(() => window.__copied), 'https://ttweew.github.io/claude-workspace/survey.html?openExternalBrowser=1');

    const asks = Object.fromEntries(ASKS.map(a => [a.id, a.options[0]])), did = '深蹲 5 下';
    const chat = '14:02 小明 ' + surveyText({ code: 'AAAA', asks, sus: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1], note: '<img src=x onerror=alert(1)>' }, { did, phone: 'iOS 18.2 · Safari 18' })
        + '\n14:03 小華 哈哈\n' + surveyText({ code: 'BBBB', asks, sus: Array(10).fill(3), note: '' }, { did: '深蹲 6 下' }) + '\n【試用問卷】 CCCC\n好不好用：1 2';
    await page.fill('#pasteBox', chat);
    assert.equal(await text(page, 'hostStatus'), '讀到 2 份；1 份不完整，沒有算');
    const want = [...surveyLines(surveySummary(readSurveys(chat).people)), '意見：<img src=x onerror=alert(1)>'];
    assert.deepEqual(await page.$$eval('#hostLines li', l => l.map(e => e.textContent)), want);
    assert.match(want[0], /^好不好用（SUS）：平均 75 分（2 人/);
    assert.equal(await page.$('#hostLines img'), null, '別人寫的意見只當文字');
    await page.click('#copyLines');
    assert.equal(await page.evaluate(() => window.__copied), want.join('\n'));
    assert.deepEqual(await violations(page), []);
    await page.fill('#pasteBox', '哈哈');
    assert.match(await text(page, 'hostStatus'), /^沒有讀到問卷的結果/);
    assert.equal(await page.isHidden('#copyLines'), true);
    await page.fill('#pasteBox', '');
    assert.equal(await text(page, 'hostStatus'), '');
    assert.deepEqual(page.errors, []);
    await context.close();
});
