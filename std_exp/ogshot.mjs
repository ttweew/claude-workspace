import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); const [, , W, OUT] = process.argv;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 }); await p.goto('file://' + W + '/tools/og-image.html'); await p.screenshot({ path: OUT }); await b.close();
