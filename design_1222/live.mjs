// 運動中的畫面：好幾種螢幕大小同一個時間點截圖（12/22，打磨 2）。用法：node live.mjs <網站資料夾> <輸出資料夾> [大小,…] [動作] [第幾下時] [之後等幾毫秒] [深度]
import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const [ROOT, OUT, which = 'p390,l844,pc', id = 'squat', n = '2', wait = '900', depth = '1', extra = ''] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const h = await import(pathToFileURL(ROOT + '/tests/browser/harness.mjs').href);
const SIZES = { p320: [320, 640, true], p360: [360, 740, true], p390: [390, 844, true], l844: [844, 390, true], l740: [740, 360, true], l568: [568, 320, true], t768: [768, 1024, true], t1024: [1024, 768, true], pc: [1366, 768, false], pc1920: [1920, 1080, false], pc600: [1280, 600, false] };
const d = Number(depth), hold = { id, depth: d, frames: 70 };
const FR = h.script([{ id, depth: 0, frames: 60 }, ...Array.from({ length: Number(n) }, () => h.rep(id, { hold: 8, rest: 20 })).flat(), ...[0.2, 0.45, 0.7, 0.9].map(f => ({ id, depth: d * f, frames: 5 })), hold, { id, depth: 0, frames: 60 }]);
const site = await h.serve(), browser = await h.launch();
await Promise.all(which.split(',').map(async k => {
    const [w, ht, mobile] = SIZES[k], { context, page } = await h.open(browser, FR, { width: w, height: ht, mobile });
    if (extra) await context.addInitScript(x => { try { for (const [a, b] of Object.entries(JSON.parse(x))) localStorage.setItem(a, b); } catch (e) {} }, extra);
    await page.goto(site.base + 'index.html?workout=' + id); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn'); await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 15000 });
    await page.waitForFunction(t => document.getElementById('hudReps').textContent === t, n, { timeout: 60000 }); await page.waitForTimeout(Number(wait));
    await page.screenshot({ path: OUT + '/' + k + '.png' }); if (page.errors && page.errors.length) console.log(k, page.errors); await context.close();
}));
await browser.close(); await site.close(); console.log('done', which);
