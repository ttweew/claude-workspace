import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
const [, , file, out] = process.argv;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }), p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 0.6 });
await p.setContent('<style>*{box-sizing:border-box;margin:0}section{position:relative;width:1920px;height:1080px}aside{display:none}</style>' + readFileSync(file, 'utf8'));
console.log(await p.evaluate(() => { const s = document.querySelector('section'); const f = s.lastElementChild.previousElementSibling; const band = s.children[2].getBoundingClientRect(); return { bandBottom: band.bottom, footTop: f.getBoundingClientRect().top, over: s.scrollHeight }; }));
await p.screenshot({ path: out }); await b.close();
