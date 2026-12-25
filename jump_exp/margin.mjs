// 最長的那幾句在 320 寬還剩多少空間：node margin.mjs <專案>
import { join } from 'node:path';
const root = process.argv[2]; const { launch, serve, open } = await import('file://' + join(root, 'tests/browser/harness.mjs'));
const browser = await launch(), site = await serve(root); const { context, page } = await open(browser, [], { width: 320, height: 844, mobile: true });
await page.goto(site.base); await page.waitForFunction(() => /已就緒/.test(document.getElementById('modelStatus').textContent));
console.log(await page.evaluate(() => { const s = document.getElementById('modelStatus'), h = document.getElementById('modelHint'), box = document.querySelector('.start-status'); const out = {}; const room = box.clientWidth; h.hidden = false;
  for (const [a, b] of [['下載 AI 檔案…', '第一次約 18 MB'], ['啟動 GPU 加速…', '第一次約 22 MB'], ['AI 載入失敗，10 秒後自動重試…', '']]) { s.textContent = a; h.textContent = b; h.hidden = !b; const w = s.getBoundingClientRect().width + (b ? h.getBoundingClientRect().width + 6 : 0); out[a + b] = Math.round(w) + '／' + room + ' px，還剩 ' + Math.round((1 - w / room) * 100) + '%'; } return out; }));
await browser.close(); await site.close();
