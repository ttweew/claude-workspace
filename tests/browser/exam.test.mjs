// 實測模式的另外兩種考法（12/24，瀏覽器端到端，假的 AI）：
//   提示有沒有用：設定選考法 → 第 1 組不提示（次數、角度、骨架蓋起來、不講話）→ 休息倒數 → 第 2 組有提示（從第 1 下算、會糾正）→ 換下一位
//   手機怎麼擺：12 顆按鈕排成一張表；其他動作寫要換哪個；實測報表的兩張卡片和 node 算的一樣
//   做到累（12/27）：一顆按鈕、不寫幾下；報表的「做到累，看得出來嗎」
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, closeCard, script, rep, settings, leaning, violations } from './harness.mjs';
import { examSet } from '../exam-sets.mjs';
import { analyzeOne } from '../../js/data/report-core.js';
import { setResult, markRedos } from '../../js/data/test-report.js';
import { degrees, trialSummary, trialVerdict } from '../../js/data/trial-report.js';
import { placeTables, placeLine } from '../../js/data/place-report.js';
import { tiredSummary, tiredText } from '../../js/data/tired-report.js';
import { percentText } from '../../js/data/metrics.js';

// 站 3 秒，然後一直做上身太前傾的深蹲（每一下都該提醒）
const FRAMES = script([{ id: 'squat', depth: 0, frames: 90 }, ...Array.from({ length: 40 }, () => rep('squat', { half: 24, rest: 15, edit: leaning(28) })).flat()]);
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
const shown = (page, id) => page.$eval('#' + id, e => getComputedStyle(e).visibility === 'visible');
async function start(exam, subject, workout = 'squat') {
    const { context, page } = await open(browser, FRAMES, { width: 390, height: 844, mobile: true });
    await page.goto(site.base + 'index.html?workout=' + workout);
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await settings(page, async () => {
        await page.click('#testToggle');
        await page.fill('#testSubject', subject);
        await page.selectOption('#testExam', exam);
        assert.deepEqual(await violations(page, '#testBox'), []);
    });
    return { context, page };
}
const camera = async page => {
    await page.click('#startBtn');
    await page.waitForFunction(() => document.getElementById('poseStatus').textContent === '已偵測到全身', null, { timeout: 20000 });
};
const begin = async (page, id) => {
    await page.click(`#testPicks button[data-condition="${id}"]`);
    await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('● 錄製中'), null, { timeout: 12000 });
};
const count = (page, n) => page.waitForFunction(x => new RegExp('網站數到 ' + x + ' 下$').test(document.getElementById('testClock').textContent), n, { timeout: 30000 });
const finish = async page => {
    await page.click('#testAction');
    await page.waitForFunction(() => document.getElementById('testState').textContent.startsWith('✓'), null, { timeout: 10000 });
};

test('提示有沒有用：不提示的組什麼都看不到、聽不到；有提示的組從第 1 下算、會糾正；做完倒數休息，三組都做完換下一位', async () => {
    const { context, page } = await start('trial', 'd');
    assert.match(await text(page, 'testOnNote'), /^實測模式開著 · 受測者 D · 提示有沒有用/);
    await camera(page);
    assert.equal(await text(page, 'testTitle'), '實測 · 受測者 D · 深蹲 · 提示有沒有用');
    assert.deepEqual(await page.$$eval('#testPicks button', l => l.map(b => b.textContent + (b.classList.contains('next') ? '←' : ''))),
        ['第 1 組（不提示） 10 下←', '第 2 組（有提示） 10 下', '第 3 組（不提示） 10 下']);
    // 還沒開始錄也不提示：先試蹲看到了提示，第 1 組就不是「平常的樣子」
    await page.waitForFunction(() => Number(document.getElementById('hudReps').textContent) >= 1, null, { timeout: 20000 });
    for (const id of ['hud', 'hudReps', 'overlay']) assert.equal(await shown(page, id), false, id);

    await begin(page, 'try1');
    await count(page, 2);
    for (const id of ['hudReps', 'overlay', 'repToast', 'formTip']) assert.equal(await shown(page, id), false, id);
    await finish(page);
    assert.equal(await text(page, 'testState'), '✓ 已存好：第 1 組（不提示） 10 下（網站算 2 下。有做滿 10 下就不用重錄，太淺的本來就不算）');
    assert.match(await text(page, 'testClock'), /^休息 (1:00|0:5\d)$/);
    const quiet = await page.evaluate(() => window.__said.filter(t => / 下|胸口|肚臍|改好了/.test(t)));
    assert.deepEqual(quiet, [], '不提示的組不報數、不糾正：' + JSON.stringify(quiet));
    assert.equal(await shown(page, 'hudReps'), false, '休息時也不提示');
    assert.deepEqual(await violations(page, '#testBar'), []);
    // 休息夠了：出聲叫第 2 組，提醒站的方向（不真的等 1 分鐘：只有控制列看到的時鐘往後撥，算次數的不能跳；12/27）
    await page.evaluate(() => { const real = performance.now.bind(performance); performance.now = () => real() + (new Error().stack.includes('test-bar.js') ? 61000 : 0); });
    await page.waitForFunction(() => document.getElementById('testClock').textContent === '休息好了，做第 2 組', null, { timeout: 3000 });
    await page.evaluate(() => { delete performance.now; });
    await page.waitForFunction(() => window.__said.includes('休息好了，準備第 2 組，站的方向和剛才一樣'), null, { timeout: 5000 });

    await begin(page, 'try2');
    await count(page, 3);
    await page.waitForTimeout(600);
    for (const id of ['hudReps', 'overlay']) assert.equal(await shown(page, id), true, id);
    const said = await page.evaluate(() => window.__said.filter(t => / 下/.test(t)));
    assert.match(said[0], /^1 下/, '從這一組的第 1 下算起：' + JSON.stringify(said));
    assert.ok(said.some(t => /胸口/.test(t)), '會糾正：' + JSON.stringify(said));
    assert.equal(await text(page, 'hudReps'), (await text(page, 'testClock')).match(/數到 (\d+) 下/)[1], '次數框和控制列同一個數字');
    await finish(page);
    await begin(page, 'try3');
    await count(page, 1);
    assert.equal(await shown(page, 'hudReps'), false);
    await finish(page);
    assert.equal(await text(page, 'testClock'), '', '最後一組不用休息');
    // 換下一位：E 也有提示，三組都還沒錄
    assert.equal(await text(page, 'testNext'), '換下一位（受測者 E）');
    await page.click('#testNext');
    assert.equal(await text(page, 'testTitle'), '實測 · 受測者 E · 深蹲 · 提示有沒有用');
    assert.equal(await page.$$eval('#testPicks .done', l => l.length), 0);
    assert.equal(await page.isHidden('#testNext'), true);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('✓ 照手機裡今天的錄製檔：試錄的刪掉，✓ 也不見；重新整理還在；同一組再錄一次先說「上一次不算」；請瀏覽器不要自動清掉', async () => {
    const { context, page } = await start('basic', 'a');
    page.on('dialog', d => d.accept());
    // 瀏覽器答不答應由它決定，這裡只看有沒有問、是不是只問一次
    const hook = () => { window.__asked = 0; StorageManager.prototype.persist = async () => { window.__asked++; return true; }; };
    await page.evaluate(hook);
    const ticks = () => page.$$eval('#testPicks button', l => l.map(b => b.classList.contains('done')));
    const good = async () => { await begin(page, 'good'); await count(page, 1); await finish(page); };
    const home = async () => {
        await page.click('#stopBtn');
        await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
        await closeCard(page);
    };
    await camera(page);
    assert.deepEqual(await ticks(), [false, false, false, false]);
    await good();
    assert.deepEqual(await ticks(), [true, false, false, false]);
    assert.equal(await page.evaluate(() => window.__asked), 1);
    // 同一組再按一次：先說清楚，主持人才不會用上一位的代號錄下一位
    await begin(page, 'good');
    assert.equal(await text(page, 'testWarn'), '受測者 A 的這一組錄過了：再錄一次，上一次的就不算。換人了要先到「設定」改代號');
    const box = await page.$eval('#testBar .test-card', e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.bottom]; });
    assert.ok(box[0] >= 0 && box[1] <= 390 && box[2] <= 844, '控制列在畫面裡：' + box);
    await count(page, 1);
    await finish(page);
    assert.equal(await page.evaluate(() => window.__asked), 1, '只問一次');
    // 主持人卡：試錄一組、確認存得進去，再刪掉。刪掉以後第一位還沒錄過
    await home();
    await page.$eval('#libraryBox', e => { e.open = true; });
    await page.check('#homeLibrary .lib-all');
    await page.click('#homeLibrary .lib-delete');
    await page.waitForFunction(() => document.getElementById('libraryBox').hidden, null, { timeout: 10000 });
    await camera(page);
    assert.deepEqual(await ticks(), [false, false, false, false]);
    await good();
    // 重新整理（手機鎖住太久、不小心滑掉）：錄到哪裡還看得到
    const again = async () => {
        await page.goto(site.base + 'index.html?workout=squat');
        await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
        await camera(page);
    };
    await again();
    assert.deepEqual(await ticks(), [true, false, false, false]);
    // 前一天排練用過同一個代號：不算今天錄過
    await page.evaluate(() => new Promise((done, fail) => {
        const open = indexedDB.open('recordings');
        open.onerror = fail;
        open.onsuccess = () => {
            const tx = open.result.transaction('items', 'readwrite'), all = tx.objectStore('items');
            all.getAll().onsuccess = e => e.target.result.forEach(i => all.put({ ...i, savedAt: i.savedAt - 86400000 }));
            tx.oncomplete = done;
        };
    }));
    await again();
    assert.deepEqual(await ticks(), [false, false, false, false]);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('手機怎麼擺：12 顆按鈕排成一張表、念得出是哪一種；拍不好不用重錄；弓箭步寫要先換動作', async () => {
    const { context, page } = await start('place', 'A');
    await camera(page);
    assert.deepEqual(await page.$$eval('#testPicks > *', l => l.slice(0, 6).map(x => x.textContent)), ['側面', '0.9', '1.8', '2', '3.6', '斜 45°']);
    const names = await page.$$eval('#testPicks button', l => l.map(b => b.getAttribute('aria-label')));
    assert.equal(names.length, 12);
    assert.equal(names[6], '斜 45° 2 公尺 5 下');
    const box = await page.$$eval('#testPicks button', l => l.map(b => b.getBoundingClientRect()).map(r => [r.left, r.right, r.height]));
    assert.ok(box.every(([l, r, h]) => l >= 0 && r <= 390 && h >= 44), JSON.stringify(box));
    assert.deepEqual(await violations(page, '#testBar'), []);
    assert.equal(await shown(page, 'hudReps'), true, '這種考法照平常的畫面');
    await begin(page, 'front200');
    await count(page, 1);
    await finish(page);
    assert.match(await text(page, 'testState'), /^✓ 已存好：正面 2 公尺 5 下（網站算 \d 下）$/);
    assert.equal(await text(page, 'testWarn'), '', '側面的人在做「正面」：這種考法不說拍得好不好');
    assert.equal(await page.$eval('#testPicks .done', b => b.getAttribute('aria-label')), '正面 2 公尺 5 下，已經錄過');
    await context.close();

    const other = await start('place', 'A', 'lunge');
    await camera(other.page);
    assert.equal(await text(other.page, 'testState'), '「手機怎麼擺」只做深蹲、伏地挺身：先換動作');
    assert.equal(await other.page.isHidden('#testPicks'), true);
    assert.deepEqual(other.page.errors, []);
    await other.context.close();
});

test('實測報表：「提示有沒有用」「手機怎麼擺」兩張卡片和 node 算的一樣，不混進抓到、誤報、四個指標', async () => {
    // B 的第 1 組有 2 下太淺，網站沒數到（12/27）：是 8／10，不是 8／8。A 第 1 組每一下都還差 20° 左右（膝蓋 84°），第 3 組到平行
    const sets = [['A', true, [5, 1, 1], 0, [84, 58, 58]], ['B', false, [4, 4, 4], 2, [58, 58, 58]]].flatMap(([s, coach, wrong, low, knee]) => [
        examSet(s, 'try1', { wrong: low ? 0 : wrong[0], low, knee: knee[0], minute: 1 }), examSet(s, 'try2', { wrong: wrong[1], knee: knee[1], coach, minute: 2 }), examSet(s, 'try3', { wrong: wrong[2], knee: knee[2], minute: 3 })
    ]).concat(examSet('A', 'side200', { minute: 4 }), examSet('A', 'side90', { minute: 5 }));
    const rows = markRedos(await Promise.all(sets.map(async s => { const r = await analyzeOne(s.text); return setResult(r.info, r.items, r.kind, r.startedAt, s.name, r.model, r.more); })));
    const { context, page } = await open(browser, FRAMES, { width: 390, height: 844, mobile: true });
    await page.goto(site.base + 'report.html');
    await page.setInputFiles('#fileInput', sets.map(s => ({ name: s.name, mimeType: 'application/json', buffer: Buffer.from(s.text) })));
    await page.waitForFunction(() => /^已分析 8 組/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    const s = trialSummary(rows), verdict = trialVerdict(s, percentText);
    assert.equal(await text(page, 'trialVerdict'), verdict.head);
    assert.equal(await text(page, 'trialWhy'), verdict.why);
    assert.deepEqual(await page.$$eval('#trialCharts figcaption', l => l.map(f => f.textContent)), ['第 2 組有提示：1 人', '第 2 組也不提示（對照）：1 人']);
    assert.match(verdict.head, /^有提示的人多蹲低 [67](\.\d)?°，但是人還太少$/);
    // 每個人的表：大字是還差幾度，小字是做對幾下；圖上的字、表上的字是同一個數字
    const [a, b] = s.people, cells = await page.$$eval('#trialTable tbody tr', l => l.map(tr => [...tr.children].map(c => [c.firstChild.textContent, c.querySelector('small')?.textContent || ''])));
    assert.deepEqual(cells, [
        [['A', '有提示'], ...a.sets.map((x, i) => ['差 ' + degrees(x.short), ['0／10', '9／10', '9／10'][i]]), ['低 ' + degrees(a.lower), '+90%']],
        [['B', '對照'], ...b.sets.map((x, i) => ['差 ' + degrees(x.short), ['8／10', '6／10', '6／10'][i]]), ['低 ' + degrees(b.lower), '−20%']]
    ]);
    assert.deepEqual(await page.$$eval('#trialCharts svg', l => l.map(g => [...g.querySelectorAll('.trial-value')].map(t => t.textContent))), [a, b].map(p => p.sets.map(x => degrees(x.short))));
    assert.deepEqual(await page.$$eval('#trialCharts svg', l => l.map(g => [...g.querySelectorAll('.trial-tick')].slice(0, 3).map(t => t.textContent))), [['平行', '10°', '20°'], ['平行', '10°', '20°']], '兩張圖的縱軸一樣');
    assert.ok(await page.$eval('#trialTable .table-wrap', e => e.scrollWidth <= e.clientWidth), '手機上不用左右滑就看得到「變化」');
    assert.match(await text(page, 'trialFacts'), /做對的比例（那篇研究用這個，我們當第二把尺）：有提示的人多進步 110 個百分點/);
    assert.match(await text(page, 'trialFacts'), /網站沒數到的當作沒做對（蹲得太淺，或沒站直就再蹲）：受測者 B 第 1 組 2 下/);
    assert.equal(await page.$eval('#placeTables .place-line', e => e.textContent), placeLine(placeTables(rows)[0], percentText));
    assert.deepEqual(await page.$$eval('#placeTables tbody tr:first-child td', l => l.map(c => c.firstChild.textContent)), ['0 下', '—', '5 下', '—']);
    assert.deepEqual(await page.$$eval('#reportSummary li', l => l.map(x => x.textContent)), ['「提示有沒有用」：A、B，6 組，結果在下面', '「手機怎麼擺」：A，2 組，結果在下面']);
    assert.equal(await page.isHidden('#metricsCard'), true);
    assert.equal(await page.isHidden('#aiDataCard'), true);
    assert.equal(await page.isHidden('#reportStats'), true);
    // 每一組的表也看得到這幾組
    assert.match(await text(page, 'reportTable'), /第 1 組（不提示）.*10 下.*再改一點 10（上身前傾 5）/);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#trialCsvBtn')]);
    assert.match(download.suggestedFilename(), /^test_trial_\d{8}_\d{4}\.csv$/);
    assert.deepEqual(await violations(page), []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('做到累：只有一顆按鈕、不寫幾下，錄的時候不報數不糾正；弓箭步寫要先換動作；報表寫說不說得出累', async () => {
    const { context, page } = await start('tired', 'A');
    assert.match(await text(page, 'testExamHint'), /做到撐不起來/);
    await camera(page);
    assert.equal(await text(page, 'testTitle'), '實測 · 受測者 A · 深蹲 · 做到累');
    assert.deepEqual(await page.$$eval('#testPicks button', l => l.map(b => b.textContent)), ['做到做不動']);
    await begin(page, 'tired');
    await count(page, 2);
    await finish(page);
    assert.equal(await text(page, 'testState'), '✓ 已存好：做到做不動（網站算 2 下）');
    const heard = await page.evaluate(() => window.__said.filter(t => / 下|胸口|越來越淺/.test(t)));
    assert.deepEqual(heard, [], '報數、提醒都會影響他的節奏：' + JSON.stringify(heard));
    assert.deepEqual(await page.$$eval('#testPicks button', l => l.map(b => b.textContent)), ['做到做不動 ✓']);
    assert.deepEqual(await violations(page, '#testBar'), []);
    assert.deepEqual(page.errors, []);
    await context.close();

    const sets = [examSet('A', 'tired', { workout: 'pushup', reps: 10, fade: 4, minute: 1 }), examSet('A', 'good', { workout: 'pushup', minute: 2 }), examSet('B', 'tired', { reps: 8, minute: 3 })];
    const rows = markRedos(await Promise.all(sets.map(async s => { const r = await analyzeOne(s.text); return setResult(r.info, r.items, r.kind, r.startedAt, s.name, r.model, r.more); })));
    const report = await open(browser, FRAMES, { width: 390, height: 844, mobile: true });
    await report.page.goto(site.base + 'report.html');
    await report.page.setInputFiles('#fileInput', sets.map(s => ({ name: s.name, mimeType: 'application/json', buffer: Buffer.from(s.text) })));
    await report.page.waitForFunction(() => /^已分析 3 組/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    const want = tiredText(tiredSummary(rows));
    assert.equal(want.head, '做到做不動的 2 組，說得出累的 1 組');
    assert.equal(await text(report.page, 'tiredVerdict'), want.head);
    assert.deepEqual(await report.page.$$eval('#tiredLines li', l => l.map(e => e.textContent)), want.lines);
    assert.equal(await report.page.isHidden('#trialCard'), true);
    const cells = await report.page.$$eval('#reportTable tbody tr', l => l.map(tr => [...tr.children].slice(3).map(c => c.textContent + (c.className ? '!' : ''))));
    assert.deepEqual(cells.filter(c => c[0] === '做到累').map(c => c[1]), ['10 下', '8 下'], '沒有應該幾下：不標成數錯');
    assert.deepEqual(await violations(report.page), []);
    assert.equal(await report.page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual(report.page.errors, []);
    await report.context.close();
});
