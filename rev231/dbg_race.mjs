import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readFileSync, writeFileSync } from 'node:fs';
const W = process.argv[2], src = readFileSync(join(W, 'tests/browser/battle.test.mjs'), 'utf8');
const { launch, serve, open, script, rep } = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), { demoLandmarks } = await import(pathToFileURL(join(W, 'tests/helpers.mjs')).href), { P } = await import(pathToFileURL(join(W, 'js/skeleton/landmarks.js')).href);
// 照測試檔裡的同一段做兩個人的動作
const part = src.slice(src.indexOf('const half = ox'), src.indexOf('let browser, site;'));
const { FAST, SLOW } = new Function('script', 'rep', 'demoLandmarks', 'P', part + '; return { FAST, SLOW };')(script, rep, demoLandmarks, P);
console.log('格數', FAST.length, SLOW.length);
const site = await serve(), browser = await launch(), { context, page } = await open(browser, FAST, { yoloOthers: [{ dx: 0, scale: 1, score: 0.9, frames: SLOW }] });
await page.goto(site.base + 'battle.html'); await page.selectOption('#battleTarget', '5'); await page.click('#openBtn');
await page.waitForFunction(() => /^開始！/.test(document.getElementById('arenaStatus').textContent), null, { timeout: 60000 });
const log = await page.evaluate(() => new Promise(done => { const out = [], t0 = performance.now(); let last = ''; const id = setInterval(() => { const g = i => document.getElementById(i), s = ['countLeft', 'countRight'].map(i => g(i).textContent).join('/') + ' ' + (g('missLeft').hidden ? '' : '左太淺') + (g('missRight').hidden ? '' : '右太淺') + ' ' + g('arenaStatus').textContent; if (s !== last) { out.push(((performance.now() - t0) / 1000).toFixed(1) + ' ' + s); last = s; } if (!g('againBtn').hidden || performance.now() - t0 > 40000) { clearInterval(id); done(out); } }, 50); }));
console.log(log.join('\n')); await browser.close(); await site.close();
