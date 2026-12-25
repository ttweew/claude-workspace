// 首頁載入 AI 的每一個階段，狀態那一行多高、下面的卡片在哪：node stages.mjs <專案>
import { join } from 'node:path';
const root = process.argv[2];
const { launch, serve, open } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const browser = await launch(), site = await serve(root);
for (const width of [320, 360, 375, 390, 412, 1440]) {
    const { context, page } = await open(browser, [], { width, height: 844, mobile: width < 700 });
    // 每次狀態的字換了，就記下那一刻的字、高度、下面卡片的位置
    await page.addInitScript(() => {
        window.__log = [];
        document.addEventListener('DOMContentLoaded', () => {
            const box = document.querySelector('.start-status'), plan = document.getElementById('planBox'), s = document.getElementById('modelStatus'), h = document.getElementById('modelHint');
            const note = () => { const t = s.textContent + (h.hidden || !h.offsetParent ? '' : '｜' + h.textContent), y = Math.round(plan.getBoundingClientRect().top + scrollY), b = Math.round(box.getBoundingClientRect().height * 10) / 10;
                const last = window.__log[window.__log.length - 1]; if (!last || last[0] !== t || last[1] !== b || last[2] !== y) window.__log.push([t, b, y]); };
            new MutationObserver(note).observe(box, { childList: true, subtree: true, characterData: true, attributes: true }); note();
        });
    });
    await page.goto(site.base); await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('modelStatus').textContent), null, { timeout: 30000 }); await page.waitForTimeout(200);
    console.log('寬', width); for (const [t, b, y] of await page.evaluate(() => window.__log)) console.log('  ', String(b).padEnd(5), String(y).padEnd(5), t);
    await context.close();
}
await browser.close(); await site.close();
