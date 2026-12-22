// 換成不同的字型時，320 寬會不會超出：列出最右邊超過畫面的元素。node overflow.mjs <專案> <寬> <字型…>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, w, ...fonts] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), H = await imp('tests/browser/harness.mjs'), { syntheticSet } = await imp('tests/synthetic-sets.mjs'); process.chdir(W);
const site = await H.serve(), browser = await H.launch(), set = syntheticSet('A', 'squat', 'heel');
for (const font of fonts) {
    const { context, page } = await H.open(browser, [], { width: +w, height: 640, mobile: true });
    await page.goto(site.base + 'replay.html'); if (font !== '-') await page.addStyleTag({ content: '*{font-family:' + font + ' !important}' }).catch(e => console.log('CSP', e.message.slice(0, 80)));
    await page.setInputFiles('#fileInput', { name: set.name, mimeType: 'application/json', buffer: Buffer.from(set.text) });
    await page.waitForFunction(() => /^已讀取/.test(document.getElementById('loadStatus').textContent)); await page.evaluate(() => document.querySelectorAll('#analysisRows > details').forEach(d => { d.open = true; })); await page.waitForTimeout(400);
    console.log(font, await page.evaluate(() => { const W = 320, out = [], root = document.documentElement, name = e => e.tagName + (e.id ? '#' + e.id : '') + '.' + (e.getAttribute('class') || '');
        // 一層一層找：藏起來就不超出的那一個，再往裡面找
        if (root.scrollWidth > W) { let at = document.body; for (;;) { let hit = null; for (const e of at.children) { const old = e.style.cssText; e.style.setProperty('display', 'none', 'important'); const fine = root.scrollWidth <= W; e.style.cssText = old; if (fine) { hit = e; break; } } if (!hit) { out.push([name(at), at.textContent.trim().slice(0, 40), Math.round(at.getBoundingClientRect().right), at.scrollWidth, at.clientWidth, [...at.children].map(name).slice(0, 6)]); break; } at = hit; } }
        return JSON.stringify([document.documentElement.scrollWidth, getComputedStyle(document.body).fontFamily.slice(0, 60), out.slice(0, 10)]); }));
    await context.close();
}
await browser.close(); await site.close();
