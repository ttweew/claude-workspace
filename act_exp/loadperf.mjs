// 首頁打開多久能按（CPU 放慢 4 倍，像中階手機）：node loadperf.mjs <專案…>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
for (const W of process.argv.slice(2)) {
    process.chdir(W); const H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href);
    const site = await H.serve(), browser = await H.launch(), out = [];
    for (let k = 0; k < 5; k++) {
        const { page, context } = await H.open(browser, [], { width: 390, height: 844, mobile: true });
        const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await context.addInitScript(() => { window.__long = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); });
        await page.goto(site.base + 'index.html'); await page.waitForFunction(() => !document.querySelector('.workout-btn').disabled && document.getElementById('startBtn').className, null, { timeout: 30000 });
        await page.waitForTimeout(1500);
        const r = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0], f = performance.getEntriesByName('first-contentful-paint')[0]; return { fcp: Math.round(f.startTime), dcl: Math.round(n.domContentLoadedEventEnd), long: window.__long }; });
        out.push(r); await context.close();
    }
    out.sort((a, b) => a.dcl - b.dcl); console.log(W.split('/').pop(), JSON.stringify(out[2])); await browser.close(); await site.close();
}
