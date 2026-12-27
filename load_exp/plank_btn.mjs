// 棒式那個測試：停止錄製以後，「下載 JSON」一直按得到嗎？每 0.25 秒看一次按鈕上面是什麼，看 30 秒
const [root, settle] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs'), { P } = await import(root + '/js/skeleton/landmarks.js');
const site = await H.serve(), browser = await H.launch();
const hips = [P.LEFT_HIP, P.RIGHT_HIP];
const PLANK = H.script([{ id: 'squat', depth: 0, frames: 60 }, { id: 'plank', depth: 0, frames: 390 },
    { id: 'plank', depth: 0, frames: 390, move: (p, k, n) => (hips.includes(k) ? { ...p, y: p.y + 0.01 * Math.sin(n / 30 * 2 * Math.PI * 0.7) } : p) }, { id: 'squat', depth: 0, frames: 60 }]);
const { context, page } = await H.open(browser, PLANK);
await context.addInitScript(() => { try { localStorage.setItem('cloudSync', '1'); localStorage.setItem('cloudAsked', '1'); } catch (e) {} window.__fakeCloud = { docs: [] }; });
await page.goto(site.base + 'index.html?workout=plank');
await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
await page.click('#startBtn');
await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
await H.tool(page, '#dataBtn'); await page.click('#recordBtn'); await H.tool(page, '#dataBtn');
await page.waitForFunction(() => document.getElementById('hudReps').textContent === '0:24', null, { timeout: 120000 });
await page.waitForTimeout(+settle);
await H.tool(page, '#dataBtn');
await page.click('#recordBtn');
const t0 = Date.now(); let last = '';
while (Date.now() - t0 < 30000) {
    const s = await page.evaluate(() => {
        const b = document.getElementById('jsonBtn'), r = b.getBoundingClientRect(), top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        return JSON.stringify({ hidden: b.hidden, box: [r.left, r.top, r.width, r.height].map(Math.round), top: top && (top.id || top.className || top.tagName), rec: document.getElementById('recordBtn').textContent, saved: document.getElementById('recordSaved').textContent, open: ['nextSet', 'summary', 'resultScreen', 'notice', 'galleryPanel', 'toolMenu'].filter(id => document.getElementById(id) && !document.getElementById(id).hidden) });
    });
    if (s !== last) console.log(((Date.now() - t0) / 1000).toFixed(1) + ' 秒', s);
    last = s; await new Promise(r => setTimeout(r, 250));
}
await page.screenshot({ path: root.replace(/\/wt_[a-z0-9_]+$/, '') + '/load_exp/plank_btn.png' });
await browser.close(); await site.close();
