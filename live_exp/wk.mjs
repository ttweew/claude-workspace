// Safari 的核心（WebKit）跑真的 AI：網站是本機的，AI 檔案用 mp/ 裡的真檔案，鏡頭換成一段照片做的影片。node wk.mjs <專案> <模型…>
import { join } from 'node:path'; import { readFileSync, existsSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [W, ...models] = process.argv.slice(2), HERE = import.meta.dirname, MPD = process.env.MPD || join(HERE, '..', 'mp');
const { launch, serve, BROWSER } = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href);
const MP = join(MPD, 'node_modules/@mediapipe/tasks-vision'), LT = join(HERE, 'litert/package'), H = { 'Access-Control-Allow-Origin': '*' };
const types = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm' }, video = readFileSync(join(HERE, 'pose.webm'));
const site = await serve(W), browser = await launch();
for (const m of models) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }), page = await context.newPage(), log = [];
  page.on('console', x => log.push(x.type() + ' ' + x.text().slice(0, 200))); page.on('pageerror', e => log.push('錯誤 ' + e.message)); page.on('crash', () => log.push('當掉了'));
  await context.route(/^https:/, r => { const n = new URL(r.request().url()).pathname.split('/').pop(), f = [join(MP, n), join(MP, 'wasm', n), join(LT, 'wasm', n), join(MPD, n)].find(existsSync); log.push('抓 ' + n + (f ? '' : '（沒有）'));
    return f ? r.fulfill({ body: readFileSync(f), contentType: types[n.split('.').pop()] || 'application/octet-stream', headers: H }) : r.fulfill({ status: 404, headers: H }); });
  await context.addInitScript(b64 => { try { localStorage.setItem('recordCountdown', '0'); } catch (e) {}
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'video/webm' }));
    MediaDevices.prototype.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; c.getContext('2d').fillRect(0, 0, 640, 480); return c.captureStream(30); };
    Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { configurable: true, get() { return this.__s || null; }, set(s) { this.__s = s; if (s) { this.loop = true; this.src = url; } else { this.removeAttribute('src'); this.load(); } } });
  }, video.toString('base64'));
  const t = Date.now(), status = () => page.evaluate(() => document.getElementById('poseStatus').textContent + ' | ' + document.getElementById('perfBtn').textContent.trim()).catch(e => e.message);
  let ok = true;
  try {
    await page.goto(site.base + 'index.html?workout=squat&model=' + m, { timeout: 30000 });
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    console.log(BROWSER, m, '載入', ((Date.now() - t) / 1000).toFixed(1) + ' 秒', await status());
    await page.click('#startBtn');
    await page.waitForFunction(() => document.getElementById('poseStatus').textContent === '已偵測到全身', null, { timeout: 30000 });
    await page.waitForTimeout(6000);
  } catch (e) { ok = false; console.log('沒過：' + e.message.split('\n')[0]); }
  console.log(BROWSER, m, ok ? 'PASS' : 'FAIL', ((Date.now() - t) / 1000).toFixed(1) + ' 秒', await status());
  console.log(log.filter(l => !/^抓/.test(l) || /沒有/.test(l)).slice(0, 14).map(l => '   ' + l).join('\n')); console.log('   ' + log.filter(l => /^抓/.test(l)).join('、').slice(0, 300));
  if (process.env.SHOT) await page.screenshot({ path: join(HERE, 'wk_' + m + '.png') });
  await context.close();
}
await browser.close(); await site.close();
