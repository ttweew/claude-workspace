import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); const [, , IN, OUT] = process.argv;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 0.5 });
await p.setContent('<style>*{margin:0;box-sizing:border-box}section{position:relative;width:1920px;height:1080px;overflow:hidden}aside{display:none}</style>' + readFileSync(IN, 'utf8')); await p.waitForTimeout(300);
console.log(await p.evaluate(() => { const s = document.querySelector('section').getBoundingClientRect(); return [...document.querySelectorAll('p,h2')].filter(e => { const r = e.getBoundingClientRect(); return r.right > s.right - 100 || r.bottom > s.bottom - 40; }).map(e => e.textContent.slice(0, 20)); }));
await p.screenshot({ path: OUT }); await b.close();
