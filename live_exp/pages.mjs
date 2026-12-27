// 本機試「每一頁打得開」：外面的檔案換成 mp/ 裡的。node pages.mjs <專案>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readFileSync, existsSync, readdirSync } from 'node:fs';
const W = process.argv[2], S = join(import.meta.dirname, '..'), imp = p => import(pathToFileURL(join(W, p)).href);
process.env.PLAYWRIGHT_CHROMIUM ||= '/opt/pw-browsers/chromium';
const { launch, serve } = await imp('tests/browser/harness.mjs'), { checkPage } = await imp('tests/live/site.mjs');
const MP = join(S, 'mp/node_modules/@mediapipe/tasks-vision'), LT = join(S, 'live_exp/litert/package'), H = { 'Access-Control-Allow-Origin': '*' };
const types = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm' };
const prepare = async context => { await context.route(/^https:/, r => { const u = new URL(r.request().url()), n = u.pathname.split('/').pop(), f = [join(MP, n), join(MP, 'wasm', n), join(LT, 'wasm', n), join(S, 'mp', n)].find(existsSync);
  return f ? r.fulfill({ body: readFileSync(f), contentType: types[n.split('.').pop()] || 'application/octet-stream', headers: H }) : (console.log('外面的檔案', u.href), r.fulfill({ status: 404, headers: H })); }); };
const site = await serve(W), browser = await launch(), files = readdirSync(W).filter(f => f.endsWith('.html')), t = Date.now();
await Promise.all([...files, '沒有這一頁.html'].map(f => checkPage(browser, f, { site: site.base, prepare })));
console.log(((Date.now() - t) / 1000).toFixed(1) + ' 秒'); await browser.close(); await site.close();
