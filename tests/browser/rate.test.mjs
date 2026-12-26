// 專家評分頁（rate.html，12/24，瀏覽器端到端）：選影片 → 順序打亂、看不到檔名、沒有聲音 → 按鈕和鍵盤按每一下、改、刪、取消
//   → 關掉再打開接著評 → 下載評分檔 → 和實測檔一起放進實測報表，數字和 node 算的一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launch, serve, violations } from './harness.mjs';
import { examSet } from '../exam-sets.mjs';
import { ratingText, readRatings, shuffled } from '../../js/data/ratings.js';
import { expertReport } from '../../js/data/expert-report.js';
import { analyzeOne } from '../../js/data/report-core.js';
import { markRedos, setResult } from '../../js/data/test-report.js';
import { percentText } from '../../js/data/metrics.js';

const CLIP = readFileSync(new URL('./fixtures/clip.webm', import.meta.url));   // 8 秒的測試畫面
// 同一段影片換檔名、大小差一點：網站當作不同的檔案
const VIDEOS = ['A1.webm', 'A3.webm', 'B1.webm', 'B3.webm'].map((name, i) => ({ name, mimeType: 'video/webm', buffer: Buffer.concat([CLIP, Buffer.alloc(i)]) }));
let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});
const text = (page, id) => page.$eval('#' + id, e => e.textContent.trim());
const marks = page => page.$$eval('#marks button', l => l.map(b => b.textContent));
async function start(page, code = 't1') {
    await page.fill('#rater', code);
    await page.setInputFiles('#fileInput', VIDEOS);
    await page.click('#startBtn');
    await page.waitForFunction(() => document.getElementById('rateVideo').readyState >= 2, null, { timeout: 15000 });
}

test('一段一段評：順序打亂、看不到檔名、沒有聲音；按鈕、鍵盤都按得到，可以改、刪、取消；關掉再打開接著評', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(site.base + 'rate.html');
    assert.equal(await page.isDisabled('#startBtn'), true);
    // 選了不是影片的、檔名看不出是誰的：說出來
    await page.setInputFiles('#fileInput', [{ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }]);
    assert.equal(await text(page, 'loadStatus'), '沒有影片：請選 MP4、MOV 或 WebM');
    await page.setInputFiles('#fileInput', [...VIDEOS, { name: '影片.webm', mimeType: 'video/webm', buffer: CLIP }]);
    assert.match(await text(page, 'loadStatus'), /^5 段影片；其中 1 段檔名看不出是誰的第幾組/);
    assert.equal(await page.isDisabled('#startBtn'), true, '沒填代號不能開始');
    assert.match(await text(page, 'standard'), /^做對：蹲到大腿差不多和地面平行/);
    assert.deepEqual(await violations(page), []);
    await start(page);
    assert.equal(await text(page, 'rateAt'), '第 1／4 段');
    assert.equal(await page.$eval('#rateVideo', v => v.muted), true, '主持人說的話、網站的提示都聽不到');
    // 整頁看不到檔名：不知道是前測還是後測
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /A1|A3|B1|B3|webm/);
    assert.deepEqual(await page.$$eval('#choices button', l => l.map(b => b.lastChild.textContent)), ['做對', '太淺', '上身前傾', '腳跟離地', '膝蓋內夾', '其他錯']);
    const seen = await page.evaluate(() => [...document.querySelectorAll('#choices button')].every(b => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.right <= 390; }));
    assert.ok(seen);

    await page.click('#choices [data-label="good"]');
    await page.waitForTimeout(300);
    await page.click('#choices [data-label="shallow"]');
    await page.waitForTimeout(300);
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('3');
    assert.deepEqual(await marks(page), ['1 做對', '2 太淺', '3 上身前傾']);
    assert.equal(await text(page, 'rateStatus'), '第 3 下：上身前傾');
    // 改第 2 下：倒回去看、按別的
    await page.click('#marks li:nth-child(2) button');
    assert.equal(await text(page, 'rateHint'), '改第 2 下：按下面的按鈕換成別的');
    await page.click('#choices [data-label="heel"]');
    assert.deepEqual(await marks(page), ['1 做對', '2 腳跟離地', '3 上身前傾']);
    // 取消的是最後按的那一個，不是時間最後面的：倒回最前面補按一下，再取消
    await page.$eval('#rateVideo', v => { v.pause(); v.currentTime = 0; });
    await page.waitForFunction(() => document.getElementById('rateVideo').currentTime === 0);
    await page.click('#choices [data-label="other"]');
    assert.equal((await marks(page))[0], '1 其他錯');
    await page.keyboard.press('Backspace');
    assert.deepEqual(await marks(page), ['1 做對', '2 腳跟離地', '3 上身前傾']);
    await page.click('#marks li:nth-child(3) button');
    await page.click('#dropBtn');
    assert.deepEqual(await marks(page), ['1 做對', '2 腳跟離地']);
    assert.deepEqual(await violations(page), []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);

    // 評完第 1 段就關掉：再打開、同一個代號、同一批影片，從第 2 段接著評。換影片時按鈕不會跳來跳去（12/26）
    const tops = await page.evaluate(async () => {
        const next = document.getElementById('nextBtn'), seen = new Set(), t0 = performance.now();
        next.click();   // 按過的那幾下跟著收起來，按鈕往上一次；之後就不該再動
        while (performance.now() - t0 < 600) { await new Promise(requestAnimationFrame); seen.add(next.getBoundingClientRect().top); }
        return [...seen];
    });
    assert.equal(tops.length, 1, '「下一段」跳過這些位置：' + tops);
    assert.equal(await text(page, 'rateAt'), '第 2／4 段');
    assert.deepEqual(await marks(page), []);
    await page.reload();
    await start(page);
    assert.equal(await text(page, 'rateAt'), '第 2／4 段');
    await page.click('#prevBtn');
    assert.deepEqual(await marks(page), ['1 做對', '2 腳跟離地']);
    // 換一位專家：什麼都還沒按，順序也不一樣
    await page.reload();
    await start(page, 'T2');
    assert.equal(await text(page, 'rateAt'), '第 1／4 段');
    assert.deepEqual(await marks(page), []);
    assert.notDeepEqual(shuffled(4, 'T1'), shuffled(4, 'T2'));

    // 評完下載：讀得回來，只有按過的那幾段
    await page.reload();
    await start(page);
    for (let i = 0; i < 3; i++) await page.click('#nextBtn');
    assert.equal(await text(page, 'doneText'), '評了 1 段、共 2 下；還有 3 段一下都沒按');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#saveBtn')]);
    assert.match(download.suggestedFilename(), /^ratings_T1_squat_\d{8}_\d{4}\.json$/);
    const file = readRatings(readFileSync(await download.path(), 'utf8'));
    assert.deepEqual([file.rater, file.videos.length, file.videos[0].marks.map(m => m.label)], ['T1', 1, ['good', 'heel']]);
    assert.equal(file.videos[0].name, VIDEOS.map(v => v.name).sort()[shuffled(4, 'T1')[0]]);
    assert.deepEqual(errors, []);
    await context.close();
});

test('分兩天評：第二天選別的影片，第一天評的還在；兩天的評分檔一起選，算同一位專家', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(site.base + 'rate.html');
    const day = async (videos, labels) => {
        await page.reload();
        await page.fill('#rater', 'T1');
        await page.setInputFiles('#fileInput', videos);
        await page.click('#startBtn');
        for (const [i, label] of labels.entries()) {
            await page.waitForFunction(() => document.getElementById('rateVideo').readyState >= 2, null, { timeout: 15000 });
            if (label) await page.click('#choices [data-label="' + label + '"]');
            if (i < labels.length - 1) await page.click('#nextBtn');
        }
    };
    await day(VIDEOS.slice(0, 2), ['good', 'lean']);
    await day(VIDEOS.slice(2), ['heel', 'other']);
    // 第三次打開選第一天的：還在，不用重評
    await day(VIDEOS.slice(0, 2), [null]);
    assert.equal(await text(page, 'rateStatus'), '這一段之前按過 1 下');
    // 四段一起選：四段都有
    await day(VIDEOS, [null, null, null, null]);
    await page.click('#nextBtn');
    assert.equal(await text(page, 'doneText'), '評了 4 段、共 4 下');
    // 把一段的刪光：那一段真的不見，別段不受影響
    await page.click('#againBtn');
    await page.click('#undoBtn');
    await day(VIDEOS, [null, null, null, null]);
    await page.click('#nextBtn');
    assert.equal(await text(page, 'doneText'), '評了 3 段、共 3 下；還有 1 段一下都沒按');
    assert.deepEqual(errors, []);
    await context.close();
});

test('實測報表：實測檔和評分檔一起選，「專家怎麼看」和 node 算的一樣；壞掉的評分檔說原因', async () => {
    const sets = [['A', true, 5, 1], ['B', false, 4, 4]].flatMap(([s, coach, a, c]) => [examSet(s, 'try1', { wrong: a, minute: 1 }), examSet(s, 'try2', { wrong: 2, coach, minute: 2 }), examSet(s, 'try3', { wrong: c, minute: 3 })]);
    const rows = markRedos(await Promise.all(sets.map(async s => { const r = await analyzeOne(s.text); return setResult(r.info, r.items, r.kind, r.startedAt, s.name, r.model, r.more); })));
    const rated = (rater, flip) => ratingText({ rater, workout: 'squat', videos: rows.filter(r => r.trial !== 2).map(r => ({ name: r.subject + r.trial + '.mp4', size: 5, marks: r.reps.map((x, i) => ({ t: x.end + 6, label: (x.mark === 'g') !== (i === flip) ? 'good' : 'lean' })) })) });
    const files = [rated('T1', 0), rated('T2', 9)], want = expertReport(files.map(readRatings), rows);
    const json = (name, body) => ({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(site.base + 'report.html');
    await page.setInputFiles('#fileInput', [...sets.map(s => json(s.name, s.text)), json('ratings_T1.json', files[0]), json('ratings_T2.json', files[1]), json('ratings_bad.json', files[0].replace('"T1"', '"<b>"'))]);
    await page.waitForFunction(() => /^已分析 6 組/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    assert.equal(await text(page, 'loadStatus'), '已分析 6 組、2 份專家評分，1 個檔案沒有讀到（見最下面）');
    assert.match(await text(page, 'badList'), /ratings_bad\.json：評分檔的評分者代號不正確/);
    assert.equal(await text(page, 'expertVerdict'), '網站和 2 位專家看法一樣的有 ' + percentText(want.site.same));
    const agree = await page.$$eval('.agree-table tbody tr', l => l.map(tr => [...tr.children].map(c => c.textContent)));
    assert.deepEqual(agree.map(r => r.slice(0, 3)), [['網站和專家（過半數）', want.site.n + ' 下', percentText(want.site.same)], ['T1 和 T2', '40 下', percentText(want.between[0].same)]]);
    assert.deepEqual(await page.$$eval('#expertTables .metrics-table tbody td', l => l.slice(4).map(c => Number(c.textContent))), ['tp', 'fn', 'fp', 'tn'].map(k => want.site.counts[k]));
    assert.match(await page.$eval('#expertFacts', e => e.textContent), /照專家看的，「提示有沒有用」：/);
    assert.deepEqual(await violations(page), []);
    assert.deepEqual(errors, []);
    await context.close();
});
