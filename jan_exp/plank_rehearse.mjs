// 彩排「每個人多撐三次棒式」（12/28）：模擬的人趴在地上的手機前面，實測模式選「做對、故意做錯」→ 棒式三組 → 匯出 zip → tools/exam-report.mjs 算
//   node plank_rehearse.mjs <專案> <輸出資料夾>   → 每個人真的偏幾公分印出來，和報表的表對
import { mkdirSync } from 'node:fs';
const [root, out] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs'), P = await import(root + '/tests/person.mjs');
mkdirSync(out, { recursive: true });
const site = await H.serve(), browser = await H.launch(), FRAME = { w: 480, h: 640 }, DIST = 2.6, LEAD = 11;
// 每個人：做對時屁股往下偏幾公分（負的是往上）、故意塌腰往下幾公分、故意翹高往上幾公分
const PEOPLE = { A: [1, 12, 14], B: [-2, 8, 16], C: [0, 10, 9], D: [2.5, 14, 12], E: [-1.5, 7.5, 18], F: [3, 11, 10], G: [-3, 9.5, 13] };
function hold(cm, sec, seed) {
    const at = P.lyingAt(DIST, 0), up = { pose: P.plank({ sag: cm / 100 }), ...at }, down = { pose: P.flat(), ...at };
    const move = (a, b, s) => [s, u => ({ pose: P.between(a.pose, b.pose, P.ease(u)), ...at })];
    return P.film([[LEAD, () => down], move(down, up, 1), [sec + 3, () => up], move(up, down, 0.8), [3, () => down]], P.PHONES.地上, { frame: FRAME, seed }).frames.map(f => f.landmarks);
}
async function run([subject, [good, sag, pike]], i) {
    const { context, page } = await H.open(browser, [], { width: 390, height: 844, mobile: true, tall: true });
    let film = [];
    for (const cdn of ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@*/**', 'https://unpkg.com/@mediapipe/tasks-vision@*/**']) {
        await context.route(cdn, route => {
            const file = new URL(route.request().url()).pathname.split('/').pop(), headers = { 'Access-Control-Allow-Origin': '*' };
            if (file === 'vision_bundle.mjs') return route.fulfill({ body: H.fakeModule(film), contentType: 'text/javascript', headers });
            if (file === 'vision_bundle.js') return route.fulfill({ body: H.fakeWorkerScript(film), contentType: 'text/javascript', headers });
            return route.fulfill({ status: 404, headers });
        });
    }
    for (const [cond, frames, sec] of [['good', hold(good, 30, 11 + i), 30], ['sag', hold(sag, 10, 31 + i), 10], ['pike', hold(-pike, 10, 51 + i), 10]]) {
        film = frames;
        await page.goto(site.base + 'index.html?workout=plank');
        await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus')?.textContent), null, { timeout: 60000 });
        await H.settings(page, async () => {
            if (!(await page.isChecked('#testToggle'))) await page.click('#testToggle');
            await page.fill('#testSubject', subject);
            await page.selectOption('#testExam', 'basic');
        });
        await page.click('#startBtn');
        await page.click(`#testPicks button[data-condition="${cond}"]`, { timeout: 15000 });
        for (;;) {
            await page.waitForTimeout(400);
            const lists = [await page.evaluate(() => (self.__fakeUsed || []).at(-1))];
            for (const w of page.workers()) lists.push(await w.evaluate(() => (self.__fakeUsed || []).at(-1)).catch(() => null));
            if (Math.max(...lists.filter(Boolean).map(x => x[0]), 0) >= (LEAD + 1 + sec + 1.5) * 30) break;
        }
        const clock = await page.evaluate(() => document.getElementById('testClock').textContent);
        await page.click('#testAction');
        await page.waitForFunction(() => /^✓/.test(document.getElementById('testState').textContent), null, { timeout: 15000 });
        const [state, warn] = await page.evaluate(() => [document.getElementById('testState').textContent, document.getElementById('testWarn').textContent]);
        console.log(subject, cond, '｜' + clock + '｜' + state + (warn ? '｜黃字：' + warn : ''));
        await page.click('#stopBtn');
        await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
        await H.closeCard(page);
    }
    if (!(await page.evaluate(() => document.getElementById('libraryBox').open))) await page.click('#libraryBox > summary');
    const box = page.locator('#homeLibrary');
    if (!(await box.locator('.lib-all').isChecked())) await box.locator('.lib-all').check();
    const [zip] = await Promise.all([page.waitForEvent('download'), box.locator('.lib-zip').click()]);
    await zip.saveAs(out + '/' + subject + '.zip');
    console.log(subject, '匯出', zip.suggestedFilename(), '錯誤', page.errors);
    await context.close();
}
const list = Object.entries(PEOPLE);
for (let k = 0; k < list.length; k += 3) await Promise.all(list.slice(k, k + 3).map((p, j) => run(p, k + j)));
await browser.close(); await site.close();
// 肩膀到腳踝在模擬的人是 135 公分，報表都當作 130：真的公分 × 130／135
for (const [s, v] of list) console.log(s, '真的（換成 130 公分的身體）：做對 ' + v.map(x => (x * 130 / 135).toFixed(1)).join('、塌腰 ／翹高 '));
