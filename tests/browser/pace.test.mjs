// 下去、停、上來各幾秒，弓箭步左右比一比（12/24，瀏覽器端到端，假的 AI，模擬的人 tests/person.mjs）
//   左腳在前蹲得深、右腳在前蹲得淺；第 5、6 下像掉下去一樣快：當下的提示、連續兩下才講、成績單、詳細分析、圖表、表格，拿去重播分析一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, openRow, usedFrames, workout, violations } from './harness.mjs';
import { film, FRAME, lunge, PHONES } from '../person.mjs';
import { PosePipeline } from '../../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../../js/analysis/tracker.js';
import { dropped } from '../../js/analysis/phases.js';

const ease = u => u * u * (3 - 2 * u), at = p => ({ pose: lunge(p), x: 0, z: 2.8, yaw: 0 });
const step = (front, drop, down = 0.9) => [[down, u => at({ u: ease(u), front, drop })], [0.3, () => at({ u: 1, front, drop })], [0.9, u => at({ u: 1 - ease(u), front, drop })], [0.6, () => at({ u: 0, front })]];
const SHOT = film([[2.5, () => at({ u: 0 })], ...[0.9, 0.9, 0.2, 0.9].flatMap(down => [...step('LEFT', 0.34, down), ...step('RIGHT', 0.24, down)]), [60, () => at({ u: 0 })]], PHONES.桌上, { workout: 'lunge' });
const squeeze = FRAME.w / FRAME.h * 480 / 640;     // 假鏡頭是橫的、模擬的手機是直拿的：左右縮成一樣的比例
const FRAMES = SHOT.frames.map(f => f.landmarks.map(([x, ...rest]) => [0.5 + (x - 0.5) * squeeze, ...rest]));
// 用網站同一套程式在 node 裡算：哪幾下「下去太快」。used：網站真的看到的格子 [第幾格, 時間]，省略時每秒 30 格都看到
//   0.2 秒只有 6 格：GitHub 的電腦慢的時候中間跳了幾格，那一下會量成 0.4 秒，就不算太快（12/25 沒過過一次；電腦放慢 12 倍重現得出來）
//   所以答案照網站這次真的看到的格子算，不寫死第 5、6 下
function fastReps(used = FRAMES.map((f, i) => [i, i * 1000 / 30])) {
    const pipeline = new PosePipeline(), tracker = new WorkoutTracker('lunge'), out = [];
    let n = 0;
    for (const [i, t] of used) {
        const lm = FRAMES[i] ? FRAMES[i].map(([x, y, z, visibility]) => ({ x, y, z, visibility })) : null;
        const { done } = tracker.update(pipeline.process(lm, t, 640, 480), t);
        if (done && ++n && dropped('lunge', done)) out.push(n);
    }
    return out;
}

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

const READ = () => {
    const text = id => document.getElementById(id).textContent;
    return {
        sides: text('sidesBox'), short: document.querySelector('#rowSides .rs-val').textContent, numbers: text('summaryLines'),
        fix: text('rsFixTitle') + '｜' + text('rsFixWhy'),
        legend: [...document.querySelectorAll('#repChart .rep-fig:nth-of-type(2) .rep-key')].map(k => k.textContent),
        parts: [...document.querySelectorAll('#repChart .rep-fig:nth-of-type(2) .rep-bar')].map(b => [...b.querySelectorAll('.rep-mark')].map(m => m.getAttribute('class').replace('rep-mark ', '')).join(' ')),
        says: [...document.querySelectorAll('#repChart .rep-fig:nth-of-type(2) .rep-bar title')].map(t => t.textContent),
        head: [...document.querySelectorAll('#repChart .rep-table th')].map(t => t.textContent),
        rows: [...document.querySelectorAll('#repChart .rep-table tbody tr')].map(tr => [...tr.cells].map(td => td.textContent))
    };
};

test('弓箭步 8 下：下去太快連續兩下才講；右腳比較淺寫在「下次先改」和左右比一比；每一下分三段；重播一樣', async () => {
    const { context, page } = await open(browser, FRAMES, { width: 390, height: 844, mobile: true });
    await workout(page, site.base, 'lunge', () => document.getElementById('hudReps').textContent === '8');
    assert.deepEqual(page.errors, []);
    const { toasts, said } = await page.evaluate(() => ({ toasts: window.__toasts.map(t => t.text), said: window.__said }));
    assert.equal(toasts.length, 8);
    assert.deepEqual(fastReps(), [5, 6], '每一格都看到的時候：第 5、6 下');
    const fast = fastReps(await usedFrames(page));
    assert.deepEqual(toasts.map((t, i) => (/下去太快/.test(t) ? i + 1 : 0)).filter(Boolean), fast, toasts.join('｜'));
    // 連續兩下都太快才講
    assert.deepEqual(said.filter(s => /^\d+ 下/.test(s)).map(s => /下去慢一點/.test(s)), Array.from({ length: 8 }, (_, i) => fast.includes(i) && fast.includes(i + 1)), said.join('｜'));
    await openRow(page, 'rowReps');
    await openRow(page, 'rowSides');
    const home = await page.evaluate(READ);
    assert.equal(home.short, '右腳比較淺');
    assert.match(home.sides, /^左右比一比：左腳在前 4 下，屁股往下腿長的 \d+%；右腳在前 4 下，屁股往下腿長的 \d+%。右腳在前比較淺，只有左腳的 (6[6-9]|7[0-6])%。$/);
    assert.match(home.fix, /^右腳在前時，再低一點｜右腳在前只蹲到左腳的 \d+%。後膝往地面放，兩邊一樣深。$/);
    assert.match(home.numbers, /每下約 \d(\.\d)? 秒（下去 \d(\.\d)?、停 0\.\d、上來 \d(\.\d)?）/);
    assert.deepEqual([...home.legend.slice(0, 3), home.legend.length], ['下去', '停', '上來', 4]);
    assert.equal(home.parts.length, 8);
    for (const p of home.parts) assert.match(p, /^down( hold)? up$/);
    assert.deepEqual(home.says.map((t, i) => (/下去太快/.test(t) ? i + 1 : 0)).filter(Boolean), fast, home.says.join('｜'));
    const col = name => home.head.indexOf(name);
    assert.deepEqual(home.rows.map(r => r[col('前腳')]), Array(4).fill(['左腳', '右腳']).flat());
    for (const r of home.rows) {
        assert.match(r[col('屁股往下')], /^\d+%$/);
        const sum = r[col('下-停-上（秒）')].split('-').reduce((a, b) => a + Number(b), 0);
        assert.equal(Math.round(sum * 10) / 10, Number(r[col('秒數')]), '三段加起來就是秒數：' + r);
    }
    assert.deepEqual(await violations(page, '#summary'), []);
    await context.close();
    // 同一段錄影重播：左右那一句一樣、每一下的三段一樣
    const replay = await open(browser, []);
    await replay.page.goto(site.base + 'replay.html?workout=lunge');
    const short = { ...SHOT, frames: SHOT.frames.filter(f => f.t < 26000) };
    await replay.page.setInputFiles('#fileInput', { name: 'pace.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(short)) });
    await replay.page.waitForFunction(() => !document.getElementById('squatCard').hidden && document.getElementById('squatTable').rows.length > 8, null, { timeout: 60000 });
    const again = await replay.page.evaluate(() => ({ sides: document.getElementById('sidesBox').textContent, short: document.querySelector('#rowSides .rs-val').textContent, head: [...document.querySelectorAll('#squatTable th[scope=col], #squatTable thead th')].map(t => t.textContent), rows: [...document.querySelectorAll('#squatTable tbody tr')].map(tr => [...tr.children].map(td => td.textContent)) }));
    assert.equal(again.short, '右腳比較淺');
    assert.match(again.sides, /右腳在前比較淺/);
    const head = again.head.slice(0, again.rows[0].length), pick = name => again.rows.map(r => r[head.indexOf(name)]);
    assert.deepEqual(pick('前腳'), Array(4).fill(['左腳', '右腳']).flat());
    for (const p of pick('下-停-上（秒）')) assert.match(p, /^\d(\.\d)?-\d(\.\d)?-\d(\.\d)?$/);
    assert.deepEqual(replay.page.errors, []);
    await replay.context.close();
});
