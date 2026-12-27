// 錄影日彩排（12/28）：模擬的人在真的網頁上照流程走一遍（設定 → 選這組要做的 → 倒數 → 錄 → 這組做完 → 匯出 zip），再用 tools/exam-report.mjs 算
//   node rehearse.mjs <工作資料夾> <輸出資料夾> <受測者代號…>   例：A B C D
// 和 tests/browser/exam.test.mjs 不同：那裡一段一段考，這裡從頭到尾一次走完，看最後的數字和模擬的人真的做的對不對得上
import { writeFileSync, mkdirSync } from 'node:fs';
const [root, out, ...subjects] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs'), P = await import(root + '/tests/person.mjs');
const { coachedCode } = await import(root + '/js/data/exams.js');
mkdirSync(out, { recursive: true });
const site = await H.serve(), browser = await H.launch(), FRAME = { w: 480, h: 640 };
const DIST = 2.6, LEAD = 10;      // 站幾秒才開始做：開鏡頭、選組、倒數 5 秒
function squats(list, seed) {
    const at = { x: 0, z: DIST, yaw: 0 }, still = sec => [sec, () => ({ pose: P.squat(), ...at })];
    const rep = r => [2.4, u => { const v = P.hump(u); return { pose: P.squat({ knee: 174 - (174 - (r.knee ?? 58)) * v, lean: r.lean ? r.lean * v : null, heel: (r.heel || 0) * v, cave: (r.cave || 0) * v }), ...at, yaw: r.yaw || 0 }; }];
    const s = [r => r];
    const script = [still(LEAD), ...list.flatMap(r => [rep(r), still(0.4)]), still(3)];
    if (list[0] && list[0].yaw) for (const p of script) { const f = p[1]; p[1] = u => ({ ...f(u), yaw: list[0].yaw }); }
    return P.film(script, P.PHONES.椅子上, { frame: FRAME, seed }).frames.map(f => f.landmarks);
}
function pushups(n, fade, seed) {
    const at = P.lyingAt(DIST, 0), still = sec => [sec, () => ({ pose: P.pushup(), ...at })];
    const script = [still(LEAD)];
    for (let i = 0; i < n; i++) { const late = i >= n - fade; script.push([late ? 4 : 2.2, u => ({ pose: P.pushup({ bend: P.hump(u) * (late ? 0.8 : 1) }), ...at })], still(late ? 2.2 : 0.3)); }
    script.push(still(3));
    return P.film(script, P.PHONES.椅子上, { frame: FRAME, seed }).frames.map(f => f.landmarks);
}
const ten = r => Array.from({ length: 10 }, () => r), five = r => Array.from({ length: 5 }, () => r);
async function run(subject, i) {
    const coach = coachedCode(subject), log = [];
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
    // 第 1 組：3 下很淺（膝蓋 138°，網站不算）、7 下膝蓋 80°（大腿還差一截）。有提示的人第 3 組蹲到平行；沒提示的人和第 1 組一樣
    const before = [...Array.from({ length: 3 }, () => ({ knee: 138 })), ...Array.from({ length: 7 }, () => ({ knee: 80 }))], after = ten({ knee: 57 });
    const plan = [
        ['trial', 'squat', 'try1', squats(before, 11 + i)],
        ['trial', 'squat', 'try2', squats(coach ? after : before, 21 + i)],
        ['trial', 'squat', 'try3', squats(coach ? after : before, 31 + i)],
        ['basic', 'squat', 'good', squats(ten({ knee: 57 }), 41 + i)],
        ['basic', 'squat', 'lean', squats(five({ knee: 70, lean: 72 }), 51 + i)],
        ['basic', 'squat', 'heel', squats(five({ knee: 60, heel: 0.07 }), 61 + i)],
        ['basic', 'squat', 'cave', squats(five({ knee: 70, cave: 0.08, yaw: 90 }), 71 + i)],
        ['tired', 'pushup', 'tired', pushups(12, 4, 81 + i)]
    ];
    for (const [exam, workout, cond, frames] of plan) {
        film = frames;
        await page.goto(site.base + 'index.html?workout=' + workout);
        await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus')?.textContent), null, { timeout: 60000 });
        await H.settings(page, async () => {
            if (!(await page.isChecked('#testToggle'))) await page.click('#testToggle');
            await page.fill('#testSubject', subject);
            await page.selectOption('#testExam', exam);
        });
        await page.click('#startBtn');
        await page.click(`#testPicks button[data-condition="${cond}"]`, { timeout: 15000 });
        for (;;) {
            await page.waitForTimeout(500);
            const lists = [await page.evaluate(() => (self.__fakeUsed || []).at(-1))];
            for (const w of page.workers()) lists.push(await w.evaluate(() => (self.__fakeUsed || []).at(-1)).catch(() => null));
            const at = Math.max(...lists.filter(Boolean).map(x => x[0]), 0);
            if (at >= frames.length - 30) break;
        }
        await page.click('#testAction');
        await page.waitForFunction(() => /^✓/.test(document.getElementById('testState').textContent), null, { timeout: 15000 });
        const [state, warn] = await page.evaluate(() => [document.getElementById('testState').textContent, document.getElementById('testWarn').textContent]);
        console.log(subject, cond, '｜' + state + (warn ? '｜黃字：' + warn : ''));
        await page.click('#stopBtn');
        await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
        await H.closeCard(page);
    }
    // 匯出：錄製檔 → 全選 → 壓縮成一個檔案
    if (!(await page.evaluate(() => document.getElementById('libraryBox').open))) await page.click('#libraryBox > summary');
    const box = page.locator('#homeLibrary');
    if (!(await box.locator('.lib-all').isChecked())) await box.locator('.lib-all').check();
    const [zip] = await Promise.all([page.waitForEvent('download'), box.locator('.lib-zip').click()]);
    await zip.saveAs(out + '/' + subject + '.zip');
    console.log(subject, '匯出', zip.suggestedFilename(), '錯誤', page.errors);
    await context.close();
}
await Promise.all(subjects.map(run));
await browser.close(); await site.close();
