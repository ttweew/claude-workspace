// 本機試 tests/live/site.mjs 的第 2、4 項（Chromium 或 Safari 的核心）：外面的檔案換成 mp/ 裡的真檔案。node wk2.mjs <專案>
import { join } from 'node:path'; import { readFileSync, existsSync, readdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [W] = process.argv.slice(2), HERE = import.meta.dirname, MPD = process.env.MPD || join(HERE, '..', 'mp'), imp = p => import(pathToFileURL(join(W, p)).href);
const { launch, serve, BROWSER } = await imp('tests/browser/harness.mjs'), { filmOf, seePerson, checkPage } = await imp('tests/live/site.mjs');
const MP = join(MPD, 'node_modules/@mediapipe/tasks-vision'), LT = join(HERE, 'litert/package'), H = { 'Access-Control-Allow-Origin': '*' };
const types = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm' };
const prepare = async context => { await context.route(/^https:/, r => { const n = new URL(r.request().url()).pathname.split('/').pop(), f = [join(MP, n), join(MP, 'wasm', n), join(LT, 'wasm', n), join(MPD, n)].find(existsSync);
  return f ? r.fulfill({ body: readFileSync(f), contentType: types[n.split('.').pop()] || 'application/octet-stream', headers: H }) : r.fulfill({ status: 404, headers: H }); }); };
const site = await serve(W), real = await launch(), t = Date.now(), sec = () => ((Date.now() - t) / 1000).toFixed(1) + ' 秒';
// Safari 核心的離線功能自己抓檔案，Playwright 攔不到：在這裡先關掉（正式網站上不關）
const browser = { newContext: o => real.newContext({ ...o, serviceWorkers: 'block' }) }, photo = readFileSync(join(MPD, 'pose.jpg'));
await Promise.all(readdirSync(W).filter(f => f.endsWith('.html') && f !== '404.html').map(f => checkPage(browser, f, { site: site.base, prepare }))); console.log('每一頁', sec());
const film = BROWSER === 'webkit' ? await filmOf(photo) : ''; console.log('影片', film.length, sec());
for (const m of ['lite', 'yolo-n']) console.log(BROWSER, m, await seePerson(browser, m, photo, { site: site.base, prepare, film }), sec());
await real.close(); await site.close();
