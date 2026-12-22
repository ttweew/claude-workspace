// 擺手機畫面的截圖：node place.mjs <網站資料夾> <輸出資料夾>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const [root, out] = process.argv.slice(2);
const h = await import(pathToFileURL(path.join(root, 'tests/browser/harness.mjs')).href);
fs.mkdirSync(out, { recursive: true });
const site = await h.serve(), browser = await h.launch();
const VIEWS = { phone: { width: 390, height: 844, mobile: true }, land: { width: 844, height: 390, mobile: true }, small: { width: 320, height: 568, mobile: true }, pc: { width: 1440, height: 810 } };
// 站太近：腳在畫面外
const close = frames => ({ id: 'squat', depth: 0, frames, edit: lm => lm.map(p => { const y = (p.y - 0.12) * 2.1 + 0.12, x = (p.x - 0.5) * 2.1 + 0.5; return { ...p, x, y, visibility: y > 1 ? 0.05 : p.visibility }; }) });
const stand = (frames, yaw = 0) => ({ id: 'squat', depth: 0, frames, yaw });
const only = (process.argv[4] || '').split(',').filter(Boolean);
for (const [name, view] of Object.entries(VIEWS)) {
    if (only.length && !only.includes(name)) continue;
    for (const [label, id, parts, wait] of [['close', 'squat', [close(4000)], 2600], ['front', 'squat', [stand(4000, 1)], 2600], ['lie', 'pushup', [stand(4000)], 2600], ['good', 'squat', [close(70), stand(4000)], 0]]) {
        const { context, page } = await h.open(browser, h.script(parts), view);
        if (process.argv[5] === 'iphone') await page.addInitScript(() => {
            Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
            setInterval(() => window.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta: 50, gamma: 0 })), 50);
        });
        await page.goto(site.base + 'index.html?workout=' + id);
        await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
        await page.click('#startBtn');
        if (wait) await page.waitForTimeout(wait);
        else await page.waitForFunction(() => document.getElementById('placeGuide').classList.contains('good'), null, { timeout: 15000 }).then(() => page.waitForTimeout(350)).catch(e => console.log(name, label, 'no cheer'));
        await page.screenshot({ path: path.join(out, name + '_' + label + '.png') });
        console.log(name, label, await page.evaluate(() => ({ on: !document.getElementById('placeGuide').hidden, say: document.querySelector('.pg-say').textContent, steps: [...document.querySelectorAll('.pg-steps li:not([hidden])')].map(l => l.textContent + ':' + l.dataset.state).join(' ') })), page.errors);
        await context.close();
    }
}
await browser.close(); await site.close();
