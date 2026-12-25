// 錄影那天結束：手機裡有八、九十段錄製檔，打開實測報表一次讀完、再全部壓縮成 zip（CPU 放慢 4 倍當手機）
//   node bigday.mjs <專案>
import { join } from 'node:path';
const root = process.argv[2], up = p => import('file://' + join(root, p)); const { launch, serve, open } = await up('tests/browser/harness.mjs'), { examSet } = await up('tests/exam-sets.mjs');
const t00 = Date.now(), sets = [], add = (...a) => sets.push(examSet(...a)); let m = 0;
for (const s of 'ABCDEFGH') for (const c of ['try1', 'try2', 'try3']) add(s, c, { coach: 'ADEH'.includes(s) && c === 'try2', wrong: 'ABCDEFGH'.indexOf(s) % 5, minute: m++ });
for (const s of 'ABCD') { for (const c of ['good', 'lean', 'heel', 'cave']) add(s, c, { wrong: c === 'lean' ? 5 : 0, minute: m++ }); for (const c of ['good', 'sag', 'pike']) for (const k of [0, 1, 2]) if (k === 0 || c === 'good') add(s + (k || ''), c, { workout: 'pushup', minute: m++ }); }
for (const a of ['side', 'diag', 'front']) for (const cm of [90, 180, 200, 360]) add('A', a + cm, { minute: m++ });
for (const s of 'EFGH') for (const c of ['good', 'lean', 'heel', 'cave']) add(s, c, { wrong: c === 'lean' ? 5 : 0, minute: m++ });
console.log('做好 ' + sets.length + ' 段，' + Math.round(sets.reduce((n, s) => n + s.text.length, 0) / 1048576) + ' MB，' + Math.round((Date.now() - t00) / 1000) + ' 秒');
const browser = await launch(), site = await serve(root), { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true }), errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(site.base + 'help.html');
for (const s of sets) await page.evaluate(async ({ name, text }) => { const { saveRecording } = await import('./js/data/library.js'); const d = JSON.parse(text); await saveRecording({ name: name.replace(/\.json$/, ''), meta: d.meta, seconds: 30, frames: 900, blob: new Blob([text], { type: 'application/json' }) }); }, s);
const cdp = await context.newCDPSession(page); await cdp.send('Performance.enable'); const heap = async () => Math.round((await cdp.send('Performance.getMetrics')).metrics.find(x => x.name === 'JSHeapUsedSize').value / 1048576) + ' MB';
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW || 4) });
await page.goto(site.base + 'report.html'); let t0 = Date.now(), peak = 0, seen = new Set();
await page.click('#phoneBtn'); const timer = setInterval(async () => { try { peak = Math.max(peak, parseInt(await heap())); seen.add(await page.$eval('#loadStatus', e => e.textContent)); } catch (e) { /* 忙 */ } }, 700);
await page.waitForFunction(() => /^(已分析|沒有可以)/.test(document.getElementById('loadStatus').textContent), null, { timeout: 280000 }); clearInterval(timer);
console.log('實測報表：' + Math.round((Date.now() - t0) / 1000) + ' 秒，記憶體最高 ' + peak + ' MB；' + await page.$eval('#loadStatus', e => e.textContent) + '；過程寫：' + [...seen].slice(0, 3).join(' / '));
await page.goto(site.base + 'index.html'); await page.waitForFunction(() => document.querySelectorAll('#homeLibrary .lib-items li').length > 50, null, { timeout: 60000 });
await page.$eval('#libraryBox', e => { e.open = true; }); await page.check('#homeLibrary .lib-all'); t0 = Date.now();
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 280000 }), page.click('#homeLibrary .lib-zip')]);
await page.waitForFunction(() => /已下載 zip|壓縮失敗/.test(document.querySelector('#homeLibrary .lib-status').textContent), null, { timeout: 60000 });
console.log('zip：' + Math.round((Date.now() - t0) / 1000) + ' 秒，' + dl.suggestedFilename() + '；' + await page.$eval('#homeLibrary .lib-status', e => e.textContent) + '；記憶體 ' + await heap());
console.log('錯誤：' + (errors.join('；') || '沒有')); await context.close(); await browser.close(); await site.close();
