// 數據面板的每顆按鈕、表格最後一列，在矮的畫面上捲得到、按得到嗎
const [root] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs');
const site = await H.serve(), browser = await H.launch();
for (const [w, h] of [[320, 568], [360, 640], [844, 390], [390, 844]]) {
    const { context, page } = await H.open(browser, H.script([{ id: 'squat', depth: 0, frames: 900 }]), { width: w, height: h, mobile: true });
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒/.test(document.getElementById('poseStatus')?.textContent), null, { timeout: 60000 });
    await page.click('#startBtn'); await page.waitForFunction(() => !document.getElementById('stage').hidden);
    await H.tool(page, '#dataBtn'); await page.click('#recordBtn'); await page.waitForTimeout(900); await page.click('#recordBtn'); await page.waitForTimeout(900);
    const bad = [];
    for (const id of ['recordBtn', 'csvBtn', 'jsonBtn', 'snapBtn', 'phoneInfoBtn', 'speedBtn', 'panelToggle', 'galleryOpen', 'smoothModeBtn']) await page.click('#' + id, { trial: true, timeout: 1500 }).catch(() => bad.push(id));
    const last = page.locator('#dataRows tr').last();
    const seen = await last.scrollIntoViewIfNeeded({ timeout: 1500 }).then(() => last.evaluate(el => { const r = el.getBoundingClientRect(), t = document.elementFromPoint(r.left + 20, (r.top + r.bottom) / 2); return !!t && el.contains(t); }), () => false);
    console.log(w + '×' + h, '按不到：', bad.join('、') || '沒有', '｜表格最後一列看得到：', seen);
    await context.close();
}
await browser.close(); await site.close();
