// 正式網站（12/27）：在外面的電腦打開真的網站看一次。壞了當天早上就知道，不會等到錄影、報告那天才發現
// 為什麼：其他的自動測試都在本機開網站、AI 換成假的，看不到「發布失敗」「下載來源不見了」「檔案被換掉」
// 看四件事：
//   1. 網站上的是最新版（檔名後面的版本號 = main 的 commit）
//   2. 每一頁都打得開，沒有程式錯誤，要用的檔案都在
//   3. AI 的檔案下載得到，內容和 sw.js 的指紋一樣（兩個下載來源，一個壞了只提醒；兩個都壞、內容不一樣才算沒過）
//   4. 真的 AI 認得出人：鏡頭換成 MediaPipe 官方的測試照片，MediaPipe、YOLO 都要說「已偵測到全身」
// 2 和 4 用 Chrome 和 iPhone 的瀏覽器核心各看一次（BROWSER=webkit）：iPhone 的背景不能用 GPU 時要改在前景跑，只有真的 AI 才考得到
// 執行：npm run test:site（要有網路和 Playwright，見 docs/architecture.md「怎麼測試」）
//   GitHub 每天早上、每次發布完自己跑一次（.github/workflows/live.yml）
//   SITE：看別的網址；EXPECT：網站應該是哪一個 commit（沒給就不比）
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BROWSER, launch, playwright } from '../browser/harness.mjs';
import { fingerprints, sources, version } from './sources.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = process.env.SITE || 'https://ttweew.github.io/claude-workspace/';
const PHOTO = 'https://storage.googleapis.com/mediapipe-assets/pose.jpg';   // 弓箭步站著、手張開，全身都在畫面裡
const lines = [];
let ok = true;
export function check(cond, msg) {
    lines.push((cond ? '✅ ' : '❌ ') + msg);
    console.log((cond ? 'PASS ' : 'FAIL ') + msg);
    ok &&= !!cond;
}
function warn(msg) {
    lines.push('⚠️ ' + msg);
    console.log('注意 ' + msg);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 下載一個檔案；連不上的再試兩次（外面的網路偶爾會斷一下）。回傳內容，拿不到是 { error }
export async function download(url) {
    let error = '';
    for (let i = 0; i < 3; i++) {
        if (i) await sleep(5000);
        try {
            const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(120000) });
            if (res.ok) return { body: Buffer.from(await res.arrayBuffer()) };
            error = 'HTTP ' + res.status;
        } catch (e) {
            error = String(e.cause && e.cause.code || e.message);
        }
    }
    return { error };
}

// 1. 剛發布完，GitHub 的伺服器要一兩分鐘才會換成新的：最多等 10 分鐘
async function checkVersion(expect) {
    let now = '';
    for (const until = Date.now() + 10 * 60000; ;) {
        const { body } = await download(SITE + 'index.html?t=' + Date.now());
        now = body ? version(String(body)) : '';
        if (now === expect || Date.now() > until) break;
        await sleep(15000);
    }
    check(now === expect, '網站是最新版：' + (now || '讀不到版本號') + (now === expect ? '' : '，應該是 ' + expect));
}

// 2. 像第一次來的人一樣打開一頁，回傳看到的問題。下載到一半被換頁、重新整理取消的（Chrome 寫 ERR_ABORTED，Safari 寫 Load request cancelled）不算
async function look(browser, url, prepare) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    if (prepare) await prepare(context);
    const page = await context.newPage(), bad = [];
    page.on('pageerror', e => bad.push('程式錯誤：' + e.message));
    // MediaPipe 平常的訊息（INFO: Created TensorFlow Lite …）也用 console.error 印，不算錯誤
    page.on('console', m => { if (m.type() === 'error' && !/^(INFO|WARNING): /.test(m.text())) bad.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) bad.push('HTTP ' + r.status() + '：' + r.url()); });
    page.on('requestfailed', r => { const why = r.failure() ? r.failure().errorText : ''; if (!/ABORTED|cancell?ed/i.test(why)) bad.push(why + '：' + r.url()); });
    try {
        await page.goto(url, { waitUntil: 'load', timeout: 60000 });
        await page.waitForTimeout(2000);
        if (!(await page.title())) bad.push('沒有標題');
    } catch (e) {
        bad.push(e.message.split('\n')[0]);
    }
    await context.close();
    return [...new Set(bad)];
}
// GitHub 忙線（5xx）、連線斷掉：隔一下再打開，最多三次，三次都這樣才算壞了。別的問題（找不到檔案、程式錯誤）第一次就算，再開幾次都一樣
//   12/27 發布完不到一分鐘，十一頁裡有一頁的一個檔案回 503，重跑就好了。偶爾一次的也說「網站壞了」，久了就沒有人看；
//   只提醒，寫出是哪一個檔案。使用者遇到的話，網頁會自己重新整理（js/ui/load-guard.js）
const BUSY = /^HTTP 5\d\d：|status of 5\d\d|^net::ERR_(CONNECTION|NETWORK|TIMED_OUT|HTTP2|QUIC|EMPTY)|connection was lost|Connection terminated|Could not connect/i;
//   site、prepare、wait：在本機試的時候（tests/browser/load-guard.test.mjs），看別的網址、先把下載來源換成別的（第 4 項也是）、隔多久再打開
export async function checkPage(browser, file, { site = SITE, prepare = null, wait = 10000 } = {}) {
    const busy = [];
    let bad;
    for (let i = 0; i < 3; i++) {
        if (i) await sleep(wait);
        bad = await look(browser, site + file, prepare);
        if (!bad.length || !bad.every(b => BUSY.test(b))) break;
        busy.push(bad);
    }
    if (!bad.length && busy.length) warn(file + '：GitHub 忙線，再打開一次就好了（' + busy.flat().slice(0, 3).join('；') + '）');
    check(!bad.length, file + (bad.length ? '：' + bad.slice(0, 5).join('；') : ''));
    return { bad, busy };
}

// 3. 一個檔案的每個下載來源
async function checkFile(name, sha, config) {
    const good = [], bad = [];
    for (const url of sources(name, SITE, config)) {
        const { body, error } = await download(url), host = new URL(url).host;
        if (!body) bad.push(host + ' 下載不到（' + error + '）');
        else if (createHash('sha256').update(body).digest('hex') !== sha) return check(false, name + '：' + host + ' 給的內容和指紋不一樣，可能被換掉了');
        else good.push(host);
    }
    if (good.length && bad.length) warn(name + '：' + bad.join('、') + '，還有 ' + good.join('、') + ' 可以用');
    check(good.length, name + '（' + (good.join('、') || bad.join('、') || '沒有下載來源') + '）');
}

// 把照片畫在 640×480 的畫布上，一直重畫（在網頁裡執行）；回傳畫布
const DRAW = `async src => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), img = new Image();
    c.width = 640; c.height = 480;
    img.src = src;
    await img.decode();
    const h = 640 * img.height / img.width, draw = () => { g.fillStyle = '#888'; g.fillRect(0, 0, 640, 480); g.drawImage(img, 0, (480 - h) / 2, 640, h); };
    draw();
    setInterval(draw, 33);
    return c;
}`;
const dataUrl = photo => 'data:image/jpeg;base64,' + photo.toString('base64');

// Linux 上的 Safari 核心，畫布的 captureStream 不會送出畫面（tests/browser/harness.mjs 的 VIDEO_AS_CAMERA 也是為了這個）：
//   先用 Chromium 把照片錄成 20 秒的影片，再讓鏡頭的 <video> 放它。真的 iPhone 用的是真的鏡頭，沒有這個問題
export async function filmOf(photo) {
    const browser = await playwright().chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {}), page = await browser.newPage();
    try {
        return await page.evaluate(`(async () => {
            const c = await (${DRAW})(${JSON.stringify(dataUrl(photo))}), parts = [], rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp8' });
            rec.ondataavailable = e => parts.push(e.data);
            const end = new Promise(r => { rec.onstop = r; });
            rec.start();
            setTimeout(() => rec.stop(), 20000);
            await end;
            return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(new Blob(parts, { type: 'video/webm' })); });
        })()`);
    } finally {
        await browser.close();
    }
}

// 4. 鏡頭換成一張照片，等網站說「已偵測到全身」，再看它每秒幾格。film：Safari 的核心要放的影片（filmOf）；wait：最多等幾毫秒
export async function seePerson(browser, model, photo, { site = SITE, prepare = null, film = '', wait = 90000 } = {}) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    if (prepare) await prepare(context);
    await context.addInitScript(`(() => {
        try { localStorage.setItem('recordCountdown', '0'); } catch (e) { /* 存不進去就照平常倒數 */ }
        MediaDevices.prototype.getUserMedia = async () => (await (${DRAW})(${JSON.stringify(dataUrl(photo))})).captureStream(30);
        const film = ${JSON.stringify(film)};
        if (film) Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', {
            configurable: true,
            get() { return this.__stream || null; },
            set(stream) {
                this.__stream = stream;
                if (!stream) { this.removeAttribute('src'); this.load(); return; }
                this.loop = true;
                this.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(film.split(',')[1]), x => x.charCodeAt(0))], { type: 'video/webm' }));
            }
        });
    })();`);
    const page = await context.newPage(), text = () => page.evaluate(() => document.getElementById('poseStatus').textContent);
    try {
        await page.goto(site + 'index.html?workout=squat&model=' + model, { timeout: 60000 });
        await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 180000 });
        await page.click('#startBtn');
        await page.waitForFunction(() => document.getElementById('poseStatus').textContent === '已偵測到全身', null, { timeout: wait });
        await page.waitForTimeout(4000);
        return { ok: true, speed: await page.evaluate(() => document.getElementById('perfBtn').textContent.trim()) };
    } catch (e) {
        return { ok: false, why: e.message.split('\n')[0] + '；畫面寫「' + (await text().catch(() => '讀不到')) + '」' };
    } finally {
        await context.close();
    }
}

async function main() {
    globalThis.location = { search: '' };   // js/config.js 會看網址的參數
    const config = await import(pathToFileURL(join(ROOT, 'js', 'config.js')).href);
    const { FIREBASE_SDK } = await import(pathToFileURL(join(ROOT, 'js', 'cloud', 'config.js')).href);
    if (process.env.EXPECT) await checkVersion(process.env.EXPECT.slice(0, 8));
    // 檔案用哪個瀏覽器都一樣，Chromium 那次看就好。同時下載：全部約 150 MB，一個一個來要等好幾分鐘
    if (BROWSER === 'chromium') {
        await Promise.all([...fingerprints(readFileSync(join(ROOT, 'sw.js'), 'utf8'))].map(([name, sha]) => checkFile(name, sha, config)));
        await Promise.all(['app', 'auth', 'firestore', 'app-check', 'ai'].map(async name => {
            const { error } = await download(FIREBASE_SDK + '/firebase-' + name + '.js');
            check(!error, '雲端、AI 教練的程式 firebase-' + name + '.js' + (error ? '：下載不到（' + error + '）' : ''));
        }));
    }
    const browser = await launch();
    try {
        await Promise.all(readdirSync(ROOT).filter(f => f.endsWith('.html')).map(file => checkPage(browser, file)));
        const { body: photo, error } = await download(PHOTO);
        if (!photo) warn('測試照片下載不到（' + error + '），沒有考 AI 認不認得出人');
        const film = photo && BROWSER === 'webkit' ? await filmOf(photo) : '';
        if (photo) for (const [model, label] of [['lite', 'MediaPipe'], ['yolo-n', 'YOLO']]) {
            const r = await seePerson(browser, model, photo, { film });
            check(r.ok, '真的 AI 認得出人，' + label + (r.ok ? '（' + r.speed + '）' : '：' + r.why));
        }
    } finally {
        await browser.close();
    }
    console.log(ok ? '全部通過' : '有項目沒過，看上面的 FAIL');
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## 正式網站' + (ok ? '沒問題' : '有狀況') + '（' + (BROWSER === 'webkit' ? 'iPhone 的瀏覽器核心' : 'Chrome') + '）\n\n' + lines.map(l => '- ' + l).join('\n') + '\n');
    process.exitCode = ok ? 0 : 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
