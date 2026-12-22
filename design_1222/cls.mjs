// 首頁載入時是誰把版面往下推（只看電腦版首頁）
import { pathToFileURL } from 'node:url';
const h = await import(pathToFileURL(process.argv[2] + '/tests/browser/harness.mjs').href), site = await h.serve(), browser = await h.launch();
for (const [w, ht, m] of [[1440, 900, false], [390, 844, true]]) { const { context, page } = await h.open(browser, [], { width: w, height: ht, mobile: m });
await page.addInitScript(() => { window.__s = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__s.push([Math.round(e.startTime), +e.value.toFixed(4), e.sources.map(s => (s.node && (s.node.id || s.node.className || s.node.nodeName)) + ' ' + Math.round(s.previousRect.y) + '→' + Math.round(s.currentRect.y) + ' h' + Math.round(s.previousRect.height) + '→' + Math.round(s.currentRect.height))]); }).observe({ type: 'layout-shift', buffered: true }); });
await page.goto(site.base); await page.waitForTimeout(1500); console.log(w, JSON.stringify(await page.evaluate(() => window.__s), null, 0)); await context.close(); }
await browser.close(); await site.close();
