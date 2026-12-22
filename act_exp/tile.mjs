// 幾張截圖排成一排：node tile.mjs <輸出> <每張寬> <圖…>
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [, , OUT, w, ...files] = process.argv;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: files.length * (+w + 10) + 10, height: 100 } });
await p.setContent('<body style="margin:10px;background:#555;display:flex;gap:10px;align-items:flex-start">' + files.map(f => '<img style="width:' + w + 'px" src="data:image/png;base64,' + readFileSync(f).toString('base64') + '">').join('') + '</body>');
await p.waitForTimeout(200); await p.screenshot({ path: OUT, fullPage: true }); await b.close();
