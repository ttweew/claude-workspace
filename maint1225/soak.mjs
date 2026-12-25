// 同一個網頁一直用，記憶體有沒有一直長：node soak.mjs <專案> <record|sets> <幾組>
//   record：實測模式，一組一組錄（每組約 9 秒、存進手機）；sets：做 4 下 → 結束 → 看成績單 → 選「還能再做幾下」→ 再做一組
import { join } from 'node:path';
const [root, mode, total] = [process.argv[2], process.argv[3], +process.argv[4]];
const { launch, serve, open, script, rep, fakeModule, fakeWorkerScript, leaning } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const CDNS = ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@*/**', 'https://unpkg.com/@mediapipe/tasks-vision@*/**'];
const one = o => rep('squat', { half: 18, hold: 6, rest: 14, ...o }), frames = script([...one(), ...one(), ...one({ edit: leaning(28) }), ...one(), { id: 'squat', depth: 0, frames: 40 }]);
const loop = body => body.replace('const f = FRAMES[i];', 'const f = FRAMES[i % FRAMES.length];');
const browser = await launch(), site = await serve(root), { context, page } = await open(browser, frames, { width: 390, height: 844, mobile: true });
for (const cdn of CDNS) await context.route(cdn, route => { const file = new URL(route.request().url()).pathname.split('/').pop(), headers = { 'Access-Control-Allow-Origin': '*' };
    if (file === 'vision_bundle.mjs') return route.fulfill({ body: loop(fakeModule(frames)), contentType: 'text/javascript', headers }); if (file === 'vision_bundle.js') return route.fulfill({ body: loop(fakeWorkerScript(frames)), contentType: 'text/javascript', headers }); return route.fulfill({ status: 404, headers }); });
await page.addInitScript(m => { try { localStorage.setItem('cloudAsked', '1'); if (m === 'record') localStorage.setItem('testMode', '{"on":true,"subject":"A","exam":"basic"}'); } catch (e) { /* 沒關係 */ } }, mode);
const cdp = await context.newCDPSession(page); await cdp.send('Performance.enable');
const measure = async n => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
    console.log(String(n).padStart(3) + ' 組　記憶體 ' + (m.JSHeapUsedSize / 1e6).toFixed(1) + ' MB　畫面元素 ' + m.Nodes + '　監聽 ' + m.JSEventListeners + '　錯誤 ' + page.errors.length); };
await page.goto(site.base + 'index.html?workout=squat'); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.click('#startBtn'); await page.waitForFunction(() => !document.getElementById('stage').hidden);
const t0 = Date.now();
for (let n = 1; n <= total; n++) {
    if (mode === 'record') {
        await page.locator('#testPicks button').nth(n % 3).click(); await page.waitForFunction(() => /這組做完/.test(document.getElementById('testAction').textContent), null, { timeout: 10000 });
        await page.waitForTimeout(9000); await page.click('#testAction'); await page.waitForFunction(() => /✓/.test(document.getElementById('testState').textContent), null, { timeout: 15000 });
    } else {
        await page.waitForFunction(() => Number(document.getElementById('hudReps').textContent) >= 4, null, { timeout: 30000 }); await page.click('#stopBtn'); await page.waitForFunction(() => !document.getElementById('resultScreen').hidden);
        await page.waitForTimeout(500); await page.locator('#rsPicks button').nth(1).click().catch(() => {}); await page.waitForTimeout(300); await page.click('#rsAgain'); await page.waitForFunction(() => !document.getElementById('stage').hidden);
    }
    if (n <= 2 || n % Math.max(1, Math.round(total / 8)) === 0) await measure(n);
}
if (mode === 'record') console.log('存了', await page.evaluate(() => new Promise(r => { const q = indexedDB.open('recordings'); q.onsuccess = () => { const g = q.result.transaction('items').objectStore('items').getAll(); g.onsuccess = () => r(g.result.length + ' 段、' + (g.result.reduce((a, x) => a + x.size, 0) / 1e6).toFixed(0) + ' MB'); }; })));
console.log(mode + ' ' + total + ' 組，' + Math.round((Date.now() - t0) / 1000) + ' 秒；錯誤：' + (page.errors.slice(0, 3).join(' / ') || '沒有')); await context.close(); await browser.close(); await site.close();
