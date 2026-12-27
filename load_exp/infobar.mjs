const [root, w = '390', h = '844', exam = 'basic'] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs');
const site = await H.serve(), browser = await H.launch();
const frames = H.script([{ id: 'squat', depth: 0, frames: 2400 }]);
const { context, page } = await H.open(browser, frames, { width: +w, height: +h, mobile: +w < 700 });
await page.goto(site.base + 'index.html?workout=squat');
await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus')?.textContent), null, { timeout: 60000 });
await H.settings(page, async () => { await page.click('#testToggle'); await page.fill('#testSubject', 'd'); await page.selectOption('#testExam', exam); });
await page.click('#startBtn');
let last = '';
const t0 = Date.now(); let n = 0;
while (Date.now() - t0 < 6000) {
    const s = await page.evaluate(() => JSON.stringify([...document.querySelectorAll('#infobar > *')].filter(e => e.checkVisibility() && e.getBoundingClientRect().height > 0).map(e => { const r = e.getBoundingClientRect(); return (e.id || e.className) + '「' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24) + '」' + [r.left, r.top, r.width, r.height].map(Math.round); })));
    if (s !== last) { console.log(((Date.now() - t0) / 1000).toFixed(2), s); if (n < 6) await page.screenshot({ path: root.replace(/\/wt_[a-z0-9_]+$/, '') + '/load_exp/info_' + (n++) + '.png' }); }
    last = s; await new Promise(r => setTimeout(r, 60));
}
await browser.close(); await site.close();
