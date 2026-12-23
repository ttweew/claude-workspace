// 實測那天的流程從頭走一遍（主持人按按鈕、模擬的受測者做）：設定 → 深蹲三組 → 成績單 → 錄製檔 → 實測報表。node host.mjs <專案> <輸出資料夾> [寬] [高]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const [, , W, OUT, w = '390', h = '844'] = process.argv; process.chdir(W); mkdirSync(OUT, { recursive: true });
const H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), P = await import(pathToFileURL(join(W, 'tests/person.mjs')).href);
const { squat, hump, film, PHONES, FRAME } = P, place = { x: 0, z: 3, yaw: 0 }, vary = i => Math.sin(i * 2.4 + 1);
const still = sec => [sec, () => ({ pose: squat(), ...place })];
const rep = (i, kind) => [[2.6, u => { const v = hump(u), deep = 82 + 6 * vary(i); return { pose: squat({ knee: 172 + (deep - 172) * v, lean: kind === 'lean' ? (180 - deep) * v * 0.72 : null, heel: kind === 'heel' ? 0.08 * v : 0 }), ...place }; }], still(0.25)];
const set = (n, kind) => Array.from({ length: n }, (_, i) => rep(i, kind)).flat(), SET = n => n * 2.85;
// 時間表（秒，從鏡頭打開算起）：按這一組 → 倒數 5 秒 → 開始做 → 按這組做完
const plan = [['good', '做對', 10, 5], ['lean', '故意上身前傾', 5, 0], ['heel', '故意腳跟離地', 5, 0]]; let t = 0; const script = [], times = [];
for (const [kind, , n] of plan) { const press = t + 4, start = press + 8; script.push(still(start - t), ...set(n, kind)); t = start + SET(n) + 1.5; script.push(still(1.5)); times.push([press, t]); t += 1; script.push(still(1)); }
script.push(still(90));
const squeeze = FRAME.w / FRAME.h * 480 / 640, FRAMES = film(script, PHONES.椅子上).frames.map(f => f.landmarks.map(([x, ...r]) => [0.5 + (x - 0.5) * squeeze, ...r]));
const site = await H.serve(), browser = await H.launch(), { page, context } = await H.open(browser, FRAMES, { width: +w, height: +h, mobile: true });
await context.addInitScript(`try { if (!sessionStorage.getItem('x')) { localStorage.removeItem('recordCountdown'); sessionStorage.setItem('x', '1'); } } catch (e) {}`);
let n = 0; const shot = async (name, full = false) => page.screenshot({ path: OUT + '/' + String(++n).padStart(2, '0') + '_' + name + '.png', fullPage: full });
const text = sel => page.$eval(sel, e => e.textContent.trim().replace(/\s+/g, ' ')).catch(() => '（沒有）');
await page.goto(site.base + 'index.html'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await H.settings(page, async () => { await page.click('#testToggle'); await page.waitForTimeout(400); await shot('設定_實測模式'); });
await page.waitForTimeout(500); await shot('首頁'); await page.click('.workout-pick-grid button[data-workout="squat"], #startGrid button[data-workout="squat"], button[data-workout="squat"]'); await page.waitForTimeout(800); await shot('選AI');
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(x => x.offsetParent && x.textContent.trim().startsWith('開始')); (b.at(-1) || document.getElementById('startBtn')).click(); });
await page.waitForFunction(() => !document.getElementById('stage').hidden); const t0 = Date.now(), until = s => page.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
await until(2.5); await shot('鏡頭'); console.log('列：', await text('#testBar'));
for (let i = 0; i < plan.length; i++) { const [kind, , ] = plan[i], [press, done] = times[i];
    await until(press); await page.click(`#testPicks button[data-condition="${kind}"]`); await page.waitForTimeout(1500); await shot('倒數_' + kind); console.log('倒數：', await text('#testBar'));
    await until(done - 4); await shot('錄製中_' + kind); console.log('錄製：', await text('#testBar'));
    await until(done); await page.click('#testAction'); await page.waitForTimeout(700); await shot('做完_' + kind); console.log('做完：', await text('#testBar'), '次數', await text('#hudReps')); }
await until(times.at(-1)[1] + 2); await page.click('#stopBtn'); await page.waitForTimeout(2500); await shot('成績單'); console.log('說的', (await page.evaluate(() => window.__said)).join('｜').slice(0, 900));
await H.closeCard(page).catch(() => {}); await page.waitForTimeout(600); await page.evaluate(() => { const e = document.getElementById('libraryBox'); e.open = true; e.scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(600); await shot('錄製檔'); console.log('錄製檔：', await text('#homeLibrary .lib-items'));
await page.goto(site.base + 'report.html'); await page.waitForTimeout(1200); await shot('報表'); const btn = await page.$$eval('button', bs => bs.filter(b => b.offsetParent).map(b => b.id + ':' + b.textContent.trim())); console.log('報表的按鈕', btn.join(' / ').slice(0, 300));
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /讀這支手機/.test(x.textContent)); b && b.click(); }); await page.waitForTimeout(6000); await shot('報表_讀完', true); console.log((await page.evaluate(() => document.querySelector('main').innerText)).slice(0, 1500));
console.log('錯誤', page.errors, '寬出去', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await context.close(); await browser.close(); await site.close();
