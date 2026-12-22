// 重播分析頁截圖（看骨架、色條的顏色）：node replay_shot.mjs <專案資料夾> <輸出前綴>
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
const [root, out] = process.argv.slice(2);
process.env.SITE_ROOT = root;
const h = await import(pathToFileURL(join(root, 'tests/browser/harness.mjs')).href);
const site = await h.serve(), browser = await h.launch();
for (const [name, q, w] of [['side', 'demo', 1280], ['front', 'demo=front', 1280], ['ph', 'demo', 390]]) {
    const { page, context } = await h.open(browser, [], { width: w, height: 900, mobile: w < 500 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(site.base + 'replay.html?workout=squat&' + q);
    await page.waitForFunction(() => /已讀取/.test(document.getElementById('loadStatus').textContent), null, { timeout: 60000 });
    await page.waitForTimeout(500);
    const box = await page.evaluate(() => { const r = document.getElementById('chart').getBoundingClientRect(), s = document.getElementById('skeleton').getBoundingClientRect(); return { y: Math.min(r.top, s.top) + scrollY - 60, b: Math.max(r.bottom, s.bottom) + scrollY + 60 }; });
    await page.screenshot({ path: `${out}_${name}.png`, fullPage: true, clip: { x: 0, y: Math.max(0, box.y), width: w, height: Math.min(1400, box.b - box.y) } });
    console.log(name, JSON.stringify(box), page.errors.length ? page.errors : 'ok');
    await context.close();
}
await browser.close(); await site.close();
