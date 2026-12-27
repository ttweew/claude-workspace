// 第一次打開首頁，在手機的行動網路上要多久才按得動：node first.mjs <專案> <每次來回幾毫秒> <Mbps> [preload]
//   preload：先把整串程式檔列在 <head>（modulepreload），看快多少
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
const [root, rtt, mbps, pre] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs');
// 這一頁用到的每個模組（照 import 一路找）
function graph(entry) {
    const seen = new Map(); const walk = (f, d) => { if (seen.has(f)) { return; } seen.set(f, d); for (const m of readFileSync(join(root, f), 'utf8').matchAll(/from '(\.{1,2}\/[\w/.-]*\.js)'/g)) walk(normalize(join(dirname(f), m[1])), d + 1); };
    walk(entry, 0); return seen;
}
const levels = f => { // 最少要來回幾次才拿得到（廣度優先）
    const d = new Map([[f, 0]]), q = [f]; while (q.length) { const x = q.shift(); for (const m of readFileSync(join(root, x), 'utf8').matchAll(/from '(\.{1,2}\/[\w/.-]*\.js)'/g)) { const y = normalize(join(dirname(x), m[1])); if (!d.has(y)) { d.set(y, d.get(x) + 1); q.push(y); } } } return d; };
const lv = levels('js/pages/main.js');
const site = await H.serve(), browser = await H.launch(), times = [];
for (let i = 0; i < 5; i++) {
    const { context, page } = await H.open(browser, [], { width: 390, height: 844, mobile: true });
    if (pre) await context.route('**/index.html*', async route => { const r = await route.fetch(); const html = (await r.text()).replace('<link rel="stylesheet" href="css/style.css">', m => [...lv.keys()].map(f => `<link rel="modulepreload" href="${f}">`).join('') + m); await route.fulfill({ response: r, body: html }); });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: +rtt, downloadThroughput: +mbps * 125000, uploadThroughput: 1e6 });
    await context.addInitScript(() => { const iv = setInterval(() => { const s = document.getElementById('poseStatus'); if (window.__t) return; if (document.querySelector('#startPicks button, .start-pick, #startBtn') && document.documentElement.dataset.ready) window.__t = performance.now(); }, 10); });
    const t0 = Date.now();
    await page.goto(site.base + 'index.html', { waitUntil: 'load' });
    const t = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const js = performance.getEntriesByType('resource').filter(r => /\/js\//.test(r.name)); return { load: Math.round(n.loadEventStart), lastJs: Math.round(Math.max(...js.map(r => r.responseEnd))), n: js.length, fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0) }; });
    times.push(t); await context.close();
}
const mid = k => times.map(t => t[k]).sort((a, b) => a - b)[2];
console.log((pre ? '先列好' : '現在'), rtt + ' ms、' + mbps + ' Mbps｜程式 ' + lv.size + ' 個，最深第 ' + Math.max(...lv.values()) + ' 層｜看到畫面 ' + mid('fcp') + ' ms，最後一個程式檔 ' + mid('lastJs') + ' ms，全部載完 ' + mid('load') + ' ms');
await browser.close(); await site.close();
