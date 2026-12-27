import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readFileSync } from 'node:fs';
const W = process.argv[2], OUT = process.argv[3], src = readFileSync(join(W, 'tests/browser/battle.test.mjs'), 'utf8');
const { launch, serve, open, script, rep } = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), { demoLandmarks } = await import(pathToFileURL(join(W, 'tests/helpers.mjs')).href), { P } = await import(pathToFileURL(join(W, 'js/skeleton/landmarks.js')).href);
const part = src.slice(src.indexOf('const half = ox'), src.indexOf('let browser, site;')), { FAST, SLOW } = new Function('script', 'rep', 'demoLandmarks', 'P', part + '; return { FAST, SLOW };')(script, rep, demoLandmarks, P);
const site = await serve(), browser = await launch();
for (const [name, size] of [['p320', { width: 320, height: 640, mobile: true }], ['p390', { width: 390, height: 844, mobile: true }], ['land', { width: 844, height: 390, mobile: true }]]) {
  const { context, page } = await open(browser, FAST, { ...size, yoloOthers: [{ dx: 0, scale: 1, score: 0.9, frames: SLOW }] });
  await page.goto(site.base + 'battle.html'); await page.selectOption('#battleTarget', '5'); await page.click('#openBtn');
  await page.waitForFunction(() => ['missLeft', 'missRight'].some(i => !document.getElementById(i).hidden), null, { timeout: 60000 }); await page.waitForTimeout(100);
  // 次數變兩位數也要放得下：量完再拍
  await page.evaluate(() => { for (const i of ['countLeft', 'countRight']) document.getElementById(i).textContent = '12'; for (const i of ['missLeft', 'missRight']) document.getElementById(i).hidden = false; });
  await page.screenshot({ path: join(OUT, 'race_' + name + '.png') });
  console.log(name, JSON.stringify(await page.evaluate(() => { const r = id => { const b = document.getElementById(id).getBoundingClientRect(); return [b.left, b.right, b.bottom].map(Math.round); }; return { left: r('sideLeft'), right: r('sideRight'), top: r('arenaTop'), w: innerWidth }; })));
  await context.close(); }
await browser.close(); await site.close();
