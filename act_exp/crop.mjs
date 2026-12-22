import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [, , FILE, OUT, w, h, ...ys] = process.argv, b = await chromium.launch(), p = await b.newPage({ viewport: { width: +w, height: +h } }); await p.goto('file://' + FILE); await p.waitForTimeout(500);
let k = 0; for (const y of ys) { await p.evaluate(v => scrollTo(0, v), +y); await p.waitForTimeout(150); await p.screenshot({ path: OUT + (++k) + '.png' }); } await b.close();
