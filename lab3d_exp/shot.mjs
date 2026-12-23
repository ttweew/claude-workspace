// 3D 動作實驗室截圖（真人的骨架，只在暫存區看，不放進 repo）：node shot.mjs <專案> <錄製檔> <輸出前面> <看第幾成的時間>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; const [, , W, REC, OUT, AT = '0.5'] = process.argv; process.chdir(W);
const H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), site = await H.serve(), b = await H.launch(), page = await b.newPage({ viewport: { width: 1000, height: 900 } });
await page.goto(site.base + 'replay.html'); await page.setInputFiles('input[type=file]', REC); await page.waitForFunction(() => { const c = document.getElementById('lab3d'); return c && c.clientWidth > 0; }, null, { timeout: 40000 }); await page.waitForTimeout(500);
await page.evaluate(at => { const t = document.getElementById('labTime'); t.value = String(Math.round(t.max * at)); t.dispatchEvent(new Event('input')); }, +AT);
for (const [name, view] of [['side', '側面'], ['angle', '斜前方']]) { await page.evaluate(v => { const x = [...document.querySelectorAll('#labViews button')].find(q => q.textContent.trim() === v); if (x) x.click(); }, view); await page.waitForTimeout(900); await (await page.$('#lab3d')).screenshot({ path: OUT + name + '.png' }); }
console.log(await page.textContent('#labReadout'), await page.textContent('#labClock')); await b.close(); await site.close();
