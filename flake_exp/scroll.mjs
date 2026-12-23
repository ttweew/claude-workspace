// 點表格的一列以後，曲線圖什麼時候捲到看得到的地方；電腦慢 rate 倍時，測試的 settled（250 毫秒沒動就當作停了）會不會太早看。node scroll.mjs <專案> <慢幾倍> <次數>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, RATE = '1', N = '3'] = process.argv; process.chdir(W);
const H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), { syntheticSet } = await import(pathToFileURL(join(W, 'tests/synthetic-sets.mjs')).href);
const site = await H.serve(), browser = await H.launch(), heel = syntheticSet('K', 'squat', 'heel', 3);
for (let i = 0; i < +N; i++) {
    const { context, page } = await H.open(browser, [], { width: 390, height: 844, mobile: true }); await page.goto(site.base + 'replay.html');
    await page.setInputFiles('#fileInput', { name: heel.name, mimeType: 'application/json', buffer: Buffer.from(heel.text) }); await page.waitForFunction(() => /^已讀取/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 }); await page.waitForTimeout(1500);
    const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +RATE });
    await page.locator('#squatTable tbody tr').nth(4).scrollIntoViewIfNeeded(); await page.waitForTimeout(800);
    await page.evaluate(() => { window.__log = []; document.addEventListener('click', () => { const t0 = performance.now(), y0 = scrollY; const f = () => { const r = document.getElementById('chart').getBoundingClientRect(); window.__log.push([Math.round(performance.now() - t0), Math.round(scrollY - y0), r.top >= 0 && r.bottom <= innerHeight]); if (performance.now() - t0 < 3000) requestAnimationFrame(f); }; f(); }, { capture: true, once: true }); });
    await page.locator('#squatTable tbody tr').nth(4).click(); const t = Date.now();
    await page.waitForFunction(() => new Promise(done => { const y = scrollY; setTimeout(() => done(y === scrollY), 250); }), null, { timeout: 10000 });
    const early = await page.evaluate(() => { const r = document.getElementById('chart').getBoundingClientRect(); return [r.top >= 0 && r.bottom <= innerHeight, Math.round(r.top), Math.round(r.bottom)]; }), waited = Date.now() - t; await page.waitForTimeout(3200);
    const log = await page.evaluate(() => window.__log), moved = log.find(x => x[1] !== 0), seen = log.find(x => x[2]); console.log(`慢 ${RATE} 倍：開始捲動 ${moved ? moved[0] : '沒動'} 毫秒、看得到 ${seen ? seen[0] : '一直沒有'} 毫秒、最後 ${log.at(-1)[2]}｜測試等了 ${waited} 毫秒就看：${JSON.stringify(early)}`);
    await context.close();
}
await browser.close(); await site.close();
