// 本機試 tests/live/site.mjs 的「真的 AI 認得出人」：下載來源換成 mp/ 裡的真檔案。node dry.mjs <專案>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readFileSync, existsSync } from 'node:fs';
const W = process.argv[2], S = join(import.meta.dirname, '..'), imp = p => import(pathToFileURL(join(W, p)).href);
process.env.PLAYWRIGHT_CHROMIUM ||= '/opt/pw-browsers/chromium';
const { launch, serve } = await imp('tests/browser/harness.mjs'), { seePerson } = await imp('tests/live/site.mjs');
const MP = join(S, 'mp/node_modules/@mediapipe/tasks-vision'), LT = join(S, 'live_exp/litert/package');
const types = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', task: 'application/octet-stream' }, H = { 'Access-Control-Allow-Origin': '*' };
const prepare = async context => { await context.route(/cdn\.jsdelivr\.net|unpkg\.com|storage\.googleapis\.com/, r => {
  const u = new URL(r.request().url()), n = u.pathname.split('/').pop(), f = [join(MP, n), join(MP, 'wasm', n), join(LT, 'wasm', n), join(S, 'mp', n)].find(existsSync);
  return f ? r.fulfill({ body: readFileSync(f), contentType: types[n.split('.').pop()] || 'application/octet-stream', headers: H }) : (console.log('沒有', u.href), r.fulfill({ status: 404, headers: H })); }); };
const site = await serve(W), browser = await launch(), photo = readFileSync(join(S, 'mp/pose.jpg'));
for (const m of ['lite', 'yolo-n']) { let t = Date.now(); console.log(m, '有人', await seePerson(browser, m, photo, { site: site.base, prepare }), ((Date.now() - t) / 1000).toFixed(1) + ' 秒'); t = Date.now(); console.log(m, '沒人', await seePerson(browser, m, readFileSync(join(S, 'live_exp/blank.jpg')), { site: site.base, prepare, wait: 8000 }), ((Date.now() - t) / 1000).toFixed(1) + ' 秒'); }
await browser.close(); await site.close();
