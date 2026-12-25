// 弓箭步「下去太快」那個測試，電腦慢幾倍時每一下量到「下去幾秒」：node pace_slow.mjs <專案> <慢幾倍,…>
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
const root = process.argv[2], up = p => import('file://' + join(root, p));
const { launch, serve, open, workout, usedFrames } = await up('tests/browser/harness.mjs'), { film, FRAME, lunge, PHONES } = await up('tests/person.mjs');
const src = readFileSync(join(root, 'tests/browser/pace.test.mjs'), 'utf8'), body = src.slice(src.indexOf('const ease'), src.indexOf('let browser, site;'));
const FRAMES = new Function('film', 'FRAME', 'lunge', 'PHONES', body + '; return FRAMES;')(film, FRAME, lunge, PHONES);
const browser = await launch(), site = await serve(root);
for (const slow of process.argv[3].split(',').map(Number)) {
    const { context, page } = await open(browser, FRAMES, { width: 390, height: 844, mobile: true });
    const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    try {
        await workout(page, site.base, 'lunge', () => document.getElementById('hudReps').textContent === '8');
        const toasts = await page.evaluate(() => window.__toasts.map(t => t.text)), used = await usedFrames(page);
        const t = used.map(u => u[1]).filter(x => x > 5000), gaps = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b);
        const rows = await page.evaluate(() => [...document.querySelectorAll('#repChart .rep-table tbody tr')].map(tr => [...tr.cells].map(td => td.textContent)));
        const head = await page.evaluate(() => [...document.querySelectorAll('#repChart .rep-table th')].map(t => t.textContent)), i = head.indexOf('下-停-上（秒）');
        console.log(slow + ' 倍：每秒 ' + (1000 * t.length / (t[t.length - 1] - t[0])).toFixed(1) + ' 格，間隔中位 ' + Math.round(gaps[gaps.length >> 1]) + '、九成 ' + Math.round(gaps[Math.floor(gaps.length * 0.9)]) + '、最長 ' + Math.round(gaps[gaps.length - 1]) + ' 毫秒；太快：' + toasts.map((x, k) => (/下去太快/.test(x) ? k + 1 : 0)).filter(Boolean) + '；下-停-上 ' + rows.map(r => r[i]).join(' '));
    } catch (e) { console.log(slow + ' 倍：' + String(e).slice(0, 140)); }
    await context.close();
}
await browser.close(); await site.close();
