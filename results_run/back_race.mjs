// 關掉一層、隔幾毫秒又打開（或打開另一層），等一下再關掉：還在不在網站上？瀏覽紀錄對不對？
// node back_race.mjs <專案資料夾> [CPU 變慢幾倍]
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const root = process.argv[2], slow = Number(process.argv[3] || 1); process.env.SITE_ROOT = root;
const h = await import(pathToFileURL(join(root, 'tests/browser/harness.mjs')).href);
const site = await h.serve(), browser = await h.launch();
const out = [];
for (const gap of [0, 1, 2, 4, 8, 12, 16, 25, 40, 80]) {
    const { page, context } = await h.open(browser, []);
    await page.goto(site.base); await page.waitForTimeout(400);
    if (slow > 1) { const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow }); }
    await page.click('#navSettings'); await page.waitForFunction(() => history.state && history.state.layer === 1); await page.waitForTimeout(200);
    const mid = await page.evaluate(async gap => {
        const wait = ms => new Promise(r => setTimeout(r, ms));
        document.getElementById('settingsDone').click();
        if (gap) await wait(gap);
        document.getElementById('navSettings').click();
        await wait(700);
        return { open: !document.getElementById('settingsScreen').hidden, state: history.state, len: history.length };
    }, gap).catch(e => ({ error: String(e).slice(0, 80) }));
    let end;
    try {
        await page.evaluate(() => document.getElementById('settingsDone').click()); await page.waitForTimeout(600);
        end = { url: page.url().replace(site.base, '/'), state: await page.evaluate(() => history.state), open: await page.evaluate(() => { const e = document.getElementById('settingsScreen'); return e ? !e.hidden : null; }) };
    } catch (e) { end = { url: page.url(), error: String(e).slice(0, 80) }; }
    out.push([gap, mid, end]);
    await context.close();
}
for (const [g, m, e] of out) console.log(String(g).padStart(3) + 'ms', '打開後', JSON.stringify(m), '｜ 再關掉', JSON.stringify(e), e.url === '/' ? '' : '← 離開網站了');
await browser.close(); await site.close();
