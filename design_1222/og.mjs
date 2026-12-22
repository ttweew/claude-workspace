import { pathToFileURL } from 'node:url';
const R = process.argv[2], h = await import(pathToFileURL(R + '/tests/browser/harness.mjs').href), browser = await h.launch();
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await page.goto(pathToFileURL(R + '/tools/og-image.html').href); await page.waitForTimeout(300); await page.screenshot({ path: R + '/icons/og.png' }); await browser.close(); console.log('og ok');
