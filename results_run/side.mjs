// 幾張圖並排成一張（檢查用）：node side.mjs 輸出.png 圖1 圖2 …
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [out, ...imgs] = process.argv.slice(2);
const data = await Promise.all(imgs.map(async f => 'data:image/png;base64,' + (await readFile(f)).toString('base64')));
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
await p.setContent('<body style="margin:0;background:#555;display:inline-flex;gap:14px;align-items:flex-start;padding:10px">' + data.map(d => `<img src="${d}">`).join('') + '</body>');
await p.waitForTimeout(150); const box = await p.locator('body').boundingBox();
await p.setViewportSize({ width: Math.ceil(box.width), height: Math.ceil(box.height) });
await p.screenshot({ path: out }); console.log(Math.ceil(box.width), Math.ceil(box.height)); await b.close();
