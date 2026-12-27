// 瀏覽器端到端測試的共用工具（10/30 從暫存區的測試工具整理進專案）：真的 Chromium 打開網站，
// 鏡頭、AI、講話都用假的，只用合成資料（示範動畫的火柴人，tests/helpers.mjs），不用組員的錄影、不用連網路
//   假鏡頭：一張一直重畫的畫布（captureStream），內容不重要，AI 是假的
//   假 AI：網站向 CDN 要 MediaPipe 時，給一個假的模組：每一格照時間回傳事先排好的骨架（frames），不下載 AI 引擎
//     網站只用到 FilesetResolver、PoseLandmarker 兩樣（骨架連線在 js/ui/draw.js 自己有），背景執行緒（importScripts）和主畫面（import）兩種都有
//   模型檔：給幾個位元組就好（假 AI 不讀它）
//   YOLO（11/21）：LiteRT.js 換成假的（fakeLiteRt），一樣照時間回傳排好的骨架（17 個點）
// 需要 Playwright 和它的 Chromium（npm run test:browser 的說明見 docs/architecture.md「怎麼測試」）
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoLandmarks } from '../helpers.mjs';
import { P } from '../../js/skeleton/landmarks.js';

// 網站的資料夾：預設是這個專案；SITE_ROOT 可以換成別的資料夾（例如改之前的程式，比較改前改後）
export const ROOT = normalize(process.env.SITE_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
const require = createRequire(import.meta.url);

// Playwright：專案不裝套件，用電腦上（或 CI 臨時裝）的；找不到時說清楚怎麼裝
export function playwright() {
    try {
        return require('playwright');
    } catch (err) {
        throw new Error('找不到 Playwright：先執行 npm install --no-save playwright 和 npx playwright install chromium（見 docs/architecture.md）');
    }
}

// axe-core（無障礙自動檢查，10/30）：要另外裝（npm install --no-save axe-core），或用 AXE_CORE 指定 axe.min.js 的位置；用到時才讀
let axe = null;
function axeSource() {
    if (axe) return axe;
    try {
        axe = readFileSync(process.env.AXE_CORE || require.resolve('axe-core/axe.min.js'), 'utf8');
    } catch (err) {
        throw new Error('找不到 axe-core：先執行 npm install --no-save axe-core（見 docs/architecture.md）');
    }
    return axe;
}
// 這一頁（或 selector 那一塊）的無障礙問題：回傳 ['規則:幾個地方 (第一個地方)']
export async function violations(page, selector = null) {
    // 用 evaluate 放進頁面（不用 addScriptTag）：網站有內容安全政策（CSP，11/17），擋得掉塞進頁面的 <script>，
    // evaluate 是瀏覽器的開發工具直接執行的，不受 CSP 管
    await page.evaluate(axeSource());
    // 進場的動畫播完再檢查（12/22 成績單）：淡入到一半時字是半透明的，對比度會算錯；一直重複的動畫（示範小人）不等
    await page.evaluate(() => Promise.race([
        Promise.allSettled(document.getAnimations().filter(a => a.effect && Number.isFinite(a.effect.getComputedTiming().endTime)).map(a => a.finished)),
        new Promise(done => setTimeout(done, 3000))
    ]).then(() => null));
    return page.evaluate(sel => window.axe.run(sel ? document.querySelector(sel) : document)
        .then(r => r.violations.map(v => v.id + ':' + v.nodes.length + ' (' + v.nodes[0].target.join(' ') + ')')), selector);
}

// 哪一種瀏覽器（12/26）：BROWSER=webkit 是和 iPhone 的 Safari 同一個核心，沒寫就是 Chromium（Android 的 Chrome）
//   Firefox 沒有放進來：測試的電腦沒有顯示卡時它不給 WebGL2，AI 的頁面都考不了
export const BROWSER = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';

// 有 PLAYWRIGHT_CHROMIUM 就用指定的 Chromium（例如雲端開發環境的 /opt/pw-browsers/chromium），不然用 Playwright 自己的
export async function launch() {
    const type = playwright()[BROWSER];
    const executablePath = BROWSER === 'chromium' && process.env.PLAYWRIGHT_CHROMIUM || undefined;
    // LANG：Linux 上沒有設語言時，瀏覽器把中文檔名（成績圖卡「深蹲_20261222.png」）換成 download（12/22）
    const env = { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' };
    return type.launch(executablePath ? { executablePath, env } : { env });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.task': 'application/octet-stream', '.webm': 'video/webm' };

// WebKit 的假鏡頭（12/26）：Linux 上的 WebKit，畫布的 captureStream 不會送出畫面（<video> 一直停在沒有畫面），
//   改成在鏡頭的 <video> 放一段影片（畫面和畫布那個一樣，不會動）；真的 iPhone 用的是真的鏡頭，沒有這個問題
//   影片有 5 分鐘（308 KB）：本來放 2 秒的一直重播，每次倒回去，Linux 上的播放程式（GStreamer）都有一點機會整個卡死
//   ffmpeg -f lavfi -i "color=0x5a88b8:s=640x480:r=30:d=300" -vf "drawbox=x=200:y=60:w=160:h=360:color=0xe8eef5:t=fill,format=yuv420p"
//     -c:v libvpx-vp9 -deadline realtime -cpu-used 8 -b:v 0 -crf 50 -g 9999 -lag-in-frames 0 camera.webm
//   手機直拿的測試（open 的 tall）放 camera-tall.webm：480×640、2 分鐘，白色方塊 x=150:y=90:w=160:h=460，其他一樣。
//     直的、橫的弄錯，骨架會被拉寬，蹲得好好的也說「上身太前傾」
const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const CAMERAS = new Map([['/__camera.webm', join(FIXTURES, 'camera.webm')], ['/__camera-tall.webm', join(FIXTURES, 'camera-tall.webm')]]);
const VIDEO_AS_CAMERA = `
  const camera = window.__tall ? '/__camera-tall.webm' : '/__camera.webm';
  Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', {
    configurable: true,
    get() { return this.__stream || null; },
    set(stream) {
      this.__stream = stream;
      if (stream) { this.loop = true; this.src = window.__cameraUrl || camera; } else { this.removeAttribute('src'); this.load(); }
    }
  });
  // 先讀進來：斷網的測試開鏡頭時，本機的網站已經連不到了
  fetch(camera).then(r => r.blob()).then(b => { window.__cameraUrl = URL.createObjectURL(b); }).catch(() => {});`;

// 在本機開網站（127.0.0.1、隨便一個沒用的 port）；回傳 { base, close, power }
// root：網站的資料夾（預設是這個專案；11/4 保養：發布時每個檔案加了版本號的複本）
// power(false) 把網站關掉、power(true) 再打開（同一個網址；12/26，用在 cutNetwork）
// site.busy（12/27，load-guard.test.mjs）：GitHub 忙線。path => 'busy' 這個檔案回 503、'cut' 連線斷掉，其他照常；asked：每個檔案被要了幾次
export function serve(root = ROOT) {
    const site = { busy: null, asked: new Map() };
    const server = createServer(async (req, res) => {
        const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        site.asked.set(path, (site.asked.get(path) || 0) + 1);
        const trouble = site.busy && site.busy(path);
        if (trouble === 'cut') { req.socket.destroy(); return; }
        if (trouble) { res.writeHead(503, { 'Content-Type': 'text/html' }).end('Service Unavailable'); return; }
        const camera = CAMERAS.get(path), file = camera || normalize(join(root, path === '/' ? 'index.html' : path));
        if (!file.startsWith(root) && !camera) { res.writeHead(403).end(); return; }
        try {
            const body = await readFile(file), type = { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' };
            // 只要其中一段（12/26）：Safari 播影片時一定這樣要，給整個檔案（200）它就不播；GitHub Pages 本來就會分段給
            const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
            if (!part || +part[1] >= body.length) { res.writeHead(200, { ...type, 'Accept-Ranges': 'bytes' }).end(body); return; }
            const from = +part[1], to = Math.min(part[2] ? +part[2] : Infinity, body.length - 1);
            res.writeHead(206, { ...type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${to}/${body.length}` }).end(body.subarray(from, to + 1));
        } catch (err) {
            res.writeHead(404).end();
        }
    });
    return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(Object.assign(site, {
        base: 'http://127.0.0.1:' + server.address().port + '/',
        close: () => new Promise(done => server.close(done)),
        power(on, port = server.address()?.port ?? this.port) {
            this.port = port;
            if (on) return new Promise(done => server.listen(port, '127.0.0.1', done));
            server.closeAllConnections();
            return new Promise(done => server.close(done));
        }
    }))));
}

// 斷網（off = true）、恢復（12/26）。Chromium 用 Playwright 的「離線」；Safari 核心的「離線」管不到離線功能
//   （Service Worker）自己的連線，改成真的把本機的網站關掉。要斷網的測試，open() 要加 offline: true
export const cutNetwork = (context, site, off) => (BROWSER === 'chromium' ? context.setOffline(off) : site.power(!off));

// ---------- 假 AI ----------

// 每一格骨架存成 [x, y, z, visibility]（小數 4 位），世界座標隨便給（假的，只要有）
const encode = lm => lm.map(p => [+p.x.toFixed(4), +p.y.toFixed(4), 0, p.visibility]);

// 排骨架：每一段是 { id（示範動畫的動作）, depth（0～1，或 i => depth）, frames（幾格）, move（i => 每個點怎麼移，可省略），
//   yaw（身體轉向鏡頭多少，tests/helpers.mjs 的 demoLandmarks；1 就是正面，12/14 正面也數，可省略）、
//   edit（(lm, i 這一段的第幾格) => 整個骨架怎麼改，例如跪姿要把腳踝移到膝蓋上面，12/14，可省略）}
// 每秒 30 格
export function script(parts) {
    const frames = [];
    for (const part of parts) {
        for (let i = 0; i < part.frames; i++) {
            const depth = typeof part.depth === 'function' ? part.depth(i) : part.depth;
            let lm = demoLandmarks(part.id, depth, { yaw: part.yaw || 0 });
            if (part.edit) lm = part.edit(lm, i);
            if (part.move) lm = lm.map((p, k) => part.move(p, k, frames.length));
            frames.push(encode(lm));
        }
    }
    return frames;
}

// 一下：下去 half 格、底部停 hold 格、起來 half 格、站直 rest 格；yaw：面對鏡頭做（12/14）；edit：整個骨架怎麼改（站直那段也改）
export function rep(id, { half = 30, hold = 0, rest = 30, move, yaw = 0, edit } = {}) {
    return [
        { id, depth: i => i / half, frames: half + 1, move, yaw, edit },
        { id, depth: 1, frames: hold, move, yaw, edit },
        { id, depth: i => 1 - i / half, frames: half + 1, move, yaw, edit },
        { id, depth: 0, frames: rest, yaw, edit }
    ];
}

// 上身太前傾（給 rep 的 edit）：上半身（肩膀以上、手）繞著髖部往前轉幾度；28 度時蹲到一半以下就會說「上身太前傾」
export const leaning = degrees => lm => {
    const hx = (lm[P.LEFT_HIP].x + lm[P.RIGHT_HIP].x) / 2 * 640, hy = (lm[P.LEFT_HIP].y + lm[P.RIGHT_HIP].y) / 2 * 480;
    const r = Math.sign(lm[P.LEFT_FOOT_INDEX].x - lm[P.LEFT_HEEL].x) * degrees * Math.PI / 180;
    return lm.map((p, k) => {
        if (k > P.RIGHT_THUMB) return p;
        const dx = p.x * 640 - hx, dy = p.y * 480 - hy;
        return { ...p, x: (hx + dx * Math.cos(r) - dy * Math.sin(r)) / 640, y: (hy + dx * Math.sin(r) + dy * Math.cos(r)) / 480 };
    });
};

// 假的 MediaPipe：第一次偵測時開始算時間（Safari 核心等畫面順了，見 CLOCK），每 1000/30 毫秒換下一格；排完了就是「沒有人」
//   self.__fakeUsed：網站真的拿到的每一格 [第幾格, 時間]（測試用 usedFrames() 讀，在 node 照一樣的格子重算）
//   電腦慢的時候網站來不及每格都拿（10/31 CI 的測試機器：跳了好幾格），算出來的數字會和每秒 30 格不一樣
//   測試影片 fixtures/frames.webm（12/9，96×32，每一格用 6 條黑白條紋寫自己是第幾格，左邊是最低位）：網站真的拿到的是影片的第幾格
//     （模型對照頁跳格準不準）。用 BroadcastChannel 送回主畫面（window.__fakeSeen，INIT 收）：模型對照頁算完會關掉背景執行緒，
//     存在背景執行緒裡的就讀不到了。只看 96×32 的畫面，別的測試不多花時間
//   Safari 的碼表只準到 1 毫秒（怕網站用時間認出是誰）：假的 AI 一瞬間就算完，量出來是 0 毫秒，網站當成還沒量到、不給速度建議。
//   Safari 核心就讓它每一格忙 2 毫秒（12/26；真的 AI 都要好幾毫秒）
// 什麼時候開始播（12/26）：Chromium 第一次偵測就開始；Safari 核心等連續 5 格都隔不到 0.2 秒（畫面順了），最多等 8 秒，等的時候一直是第 0 格
//   GitHub 每次都是全新的機器，第一次開鏡頭會整個停住一兩秒。停超過 1.5 秒，網站照設計把進行中的那一下作廢，次數就少一下
const CLOCK = `let t0 = null, firstAt = null, lastAt = null, steady = 0;
function frameAt(ts) {
    if (t0 === null) {
        steady = lastAt !== null && ts - lastAt < 200 ? steady + 1 : 1;
        lastAt = ts;
        if (firstAt === null) firstAt = ts;
        if (steady >= ${BROWSER === 'webkit' ? 5 : 1} || ts - firstAt > 8000) t0 = ts;
    }
    return t0 === null ? 0 : Math.floor((ts - t0) / (1000 / 30));
}`;
const BUSY = BROWSER === 'webkit' ? 'for (const until = performance.now() + 2; performance.now() < until;);' : '';
// stuck（12/27，js/ai/refind.js）：AI 一開始骨架就亂掉、好不回來，一直重複播這一串；網站叫它重新找（給一張空白的小圖）之後才開始播 frames。
//   有給 stuck（空的也算）才把每一次重新找記下來（seenFrames 的 again 1、2…）：平常不記，換模型時的暖機也是一張空白的小圖，分不出來
function fakeBody(frames, stuck = null) {
    return `const FRAMES = ${JSON.stringify(frames)}, STUCK = ${JSON.stringify(stuck)};
let calls = 0, again = 0;
const toPoints = f => f.map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
const toWorld = f => f.map(([x, y]) => ({ x: x - 0.5, y: y - 0.5, z: 0 }));
const used = self.__fakeUsed = [];
const seenChannel = new BroadcastChannel('fake-seen');
let probe = null;
function frameCode(source) {
    probe = probe || new OffscreenCanvas(6, 1).getContext('2d', { willReadFrequently: true });
    probe.drawImage(source, 0, 0, 6, 1);
    const d = probe.getImageData(0, 0, 6, 1).data;
    let n = 0;
    for (let b = 0; b < 6; b++) if (d[b * 4] > 128) n |= 1 << b;
    return n;
}
${CLOCK}
const fake = {
    detectForVideo(source, ts) {
        ${BUSY}
        // 網站量畫面亮度、開頭試算用的小圖（64 寬）：不算
        if (source && source.width === 64) {
            if (STUCK && calls) seenChannel.postMessage('again ' + (++again));     // 不是開頭暖機的那一張
            return { landmarks: [], worldLandmarks: [] };
        }
        if (STUCK && STUCK.length && !again) {
            const f = STUCK[calls++ % STUCK.length];
            return { landmarks: [toPoints(f)], worldLandmarks: [toWorld(f)] };
        }
        calls++;
        if (source && (source.videoWidth || source.width) === 96 && (source.videoHeight || source.height) === 32) seenChannel.postMessage(frameCode(source));
        const i = frameAt(ts);
        used.push([i, ts]);
        const f = FRAMES[i];
        return f ? { landmarks: [toPoints(f)], worldLandmarks: [toWorld(f)] } : { landmarks: [], worldLandmarks: [] };
    },
    close() {}
};
const FilesetResolver = { async forVisionTasks(base) { return { wasmLoaderPath: base + '/vision_wasm_internal.js', wasmBinaryPath: base + '/vision_wasm_internal.wasm' }; } };
class PoseLandmarker { static async createFromOptions() { return fake; } }`;
}
export const fakeModule = (frames, stuck) => fakeBody(frames, stuck) + '\nexport { FilesetResolver, PoseLandmarker };\n';
// AI_FREEZE=900 npm run test:browser：AI 的背景執行緒每 5 秒停住 900 毫秒（12/27；網頁停住的是 FREEZE，見 open）
const AI_FREEZE = process.env.AI_FREEZE ? `setInterval(() => { for (const until = Date.now() + ${Number(process.env.AI_FREEZE)}; Date.now() < until;); }, 5000);\n` : '';
export const fakeWorkerScript = (frames, stuck) => '(() => {\n' + fakeBody(frames, stuck) + '\nself.Vision = { FilesetResolver, PoseLandmarker };\n' + AI_FREEZE + '})();\n';

// 假的 YOLO（11/21）：YOLO 的背景執行緒（js/ai/yolo-worker.js）向網站要 vendor/litertjs/litert-core.js（LiteRT.js）時給假的：
//   不載入 AI 引擎、不跑模型；每一格照網站送來的時間（和假的 MediaPipe 一樣：第一次偵測開始，每 1000/30 毫秒換下一格）
//   回傳排好的骨架裡 COCO 的 17 個點（時間從背景執行緒收到的 detect 訊息拿）
//   輸出的格式和真的模型一樣（[300, 57]，320×320 裡的像素）：背景執行緒裁切、縮放畫面（drawImage 的參數）照實換算回去，
//   網站「先框出人」、補灰邊、換回整個畫面的算法都一起測到
//   量速度時（還沒畫畫面）回傳沒有人
//   others（11/22，畫面裡有好幾個人）：另外站著不動的人 [{ dx, scale, score }]：第 0 格的姿勢以腳底為準縮小 scale 倍、往右移 dx（畫面寬的比例），
//     分數 score；不在這次給模型看的那一塊裡（「先框出人」只看人附近）就找不到他，和真的模型一樣
//     frames（12/1，雙人對戰）：這個人自己的骨架（script() 排的，和 frames 同一個時間），有的話他照這個動，不是站著不動
//   gpu（11/27，手機的 GPU 算錯）：假裝有真的 GPU（背景執行緒的 navigator.gpu），用 GPU 算時：
//     'ok' 和 CPU 一樣、'zeros' 每個數字都是 0（這台電腦的軟體 GPU 強制半精度時就是這樣）、'blind' 啟動時正常，畫面上有人時全部給 0；
//     CPU 每次多花 15 毫秒，GPU 才會被選上（手機也是 GPU 比較快）；量速度時給像真的模型看全灰畫面的輸出（300 個框、分數很低），對答案才比得出來
//     self.__fakeCompiles：每次編譯的運算方式和精度；self.__fakeRuns：有畫面的格子 GPU、CPU 各算了幾次
const COCO_FROM_33 = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
export const fakeLiteRt = (frames, others = [], gpu = null) => `const FRAMES = ${JSON.stringify(frames)};
const OTHERS = ${JSON.stringify(others)};
const COCO = ${JSON.stringify(COCO_FROM_33)};
const GPU = ${JSON.stringify(gpu)};
const used = self.__fakeUsed = [];
const compiles = self.__fakeCompiles = [];
const runs = self.__fakeRuns = { GPU: 0, CPU: 0 };
let drawn = null, ts = null;
${CLOCK}
const handler = self.onmessage;
// 每一格（detect）重新看畫了什麼：同一格可以算好幾次（GPU 和 CPU 對答案時兩個都算）
self.onmessage = e => {
    if (e.data && e.data.type === 'detect') {
        ts = e.data.ts;
        drawn = null;
    }
    return handler.call(self, e);
};
if (GPU) Object.defineProperty(self.navigator, 'gpu', { configurable: true, value: { requestAdapter: async () => ({ info: { vendor: 'fake', architecture: GPU } }) } });
function blank() {
    const out = new Float32Array(300 * 57);
    if (!GPU) return out;
    for (let r = 0; r < 300; r++) {
        out.set([10 + r % 50, 20 + r % 30, 200 + r % 40, 260, 0.0003, 0], r * 57);
        for (let j = 0; j < 17; j++) out.set([100 + j, 120 + j, 0.01], r * 57 + 6 + j * 3);
    }
    return out;
}
const draw = OffscreenCanvasRenderingContext2D.prototype.drawImage;
OffscreenCanvasRenderingContext2D.prototype.drawImage = function (img, sx, sy, sw, sh, dx, dy, dw, dh) {
    if (arguments.length === 9) drawn = { W: img.width, H: img.height, sx, sy, sw, sh, dx, dy, dw, dh };
    return draw.apply(this, arguments);
};
export async function loadLiteRt() {}
export class Tensor {
    constructor(values, shape) { this.values = values; this.shape = shape; }
    async data() { return this.values; }
    delete() {}
}
export async function loadAndCompile(model, options) {
    const onGpu = !!options && options.accelerator === 'webgpu';
    compiles.push({ accelerator: options && options.accelerator, precision: options && options.gpuOptions ? options.gpuOptions.precision : undefined });
    return {
        async run() {
            if (GPU && !onGpu) await new Promise(r => setTimeout(r, 15));
            const out = new Float32Array(300 * 57);
            const d = drawn;
            if (!d) return [new Tensor(onGpu && GPU === 'zeros' ? out : blank())];
            runs[onGpu ? 'GPU' : 'CPU']++;
            if (onGpu && GPU !== 'ok') return [new Tensor(out)];
            const now = typeof ts === 'number' ? ts : performance.now();
            const i = frameAt(now);
            used.push([i, now]);
            const f = FRAMES[i];
            if (!f) return [new Tensor(out)];
            const x = v => d.dx + (v * d.W - d.sx) * d.dw / d.sw, y = v => d.dy + (v * d.H - d.sy) * d.dh / d.sh;
            const xs = COCO.map(k => x(f[k][0])), ys = COCO.map(k => y(f[k][1]));
            out.set([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 0.9, 0]);
            COCO.forEach((k, j) => out.set([xs[j], ys[j], f[k][3]], 6 + j * 3));
            let row = 1;
            for (const o of OTHERS) {
                const g = o.frames ? o.frames[Math.min(i, o.frames.length - 1)] : FRAMES[0];
                const ox = COCO.map(k => x(0.45 + (g[k][0] - 0.45) * o.scale + o.dx)), oy = COCO.map(k => y(0.93 - (0.93 - g[k][1]) * o.scale));
                if (Math.max(...ox) < d.dx || Math.min(...ox) > d.dx + d.dw || Math.max(...oy) < d.dy || Math.min(...oy) > d.dy + d.dh) continue;
                out.set([Math.min(...ox), Math.min(...oy), Math.max(...ox), Math.max(...oy), o.score, 0], row * 57);
                COCO.forEach((k, j) => out.set([ox[j], oy[j], g[k][3]], row * 57 + 6 + j * 3));
                row++;
            }
            return [new Tensor(out)];
        },
        delete() {}
    };
}
`;

// 網站真的拿到的格子（照時間排好）：AI 在背景執行緒（pose-worker.js）或主畫面，兩邊都看
export async function usedFrames(page) {
    const lists = [await page.evaluate(() => self.__fakeUsed || [])];
    for (const w of page.workers()) lists.push(await w.evaluate(() => self.__fakeUsed || []));
    return lists.flat().sort((a, b) => a[1] - b[1]);
}

// 網站真的拿到的是測試影片 fixtures/frames.webm 的第幾格（12/9，照拿到的順序）：假的 MediaPipe 在背景執行緒或主畫面都會送回來
export async function seenFrames(page) {
    return page.evaluate(() => window.__fakeSeen.slice());
}

// 網站的碼表（12/26）：開鏡頭之後，兩格之間最多走 0.1 秒。電腦停住，裡面的時間也停住
//   為什麼：GitHub 的電腦常常突然停住零點幾秒。時間照走的話，假的人自己做下去，網站沒看到最低點就不算「到位」、
//     換動作時少數一下；每次沒過的測試都不一樣，一項一項改不完（#218、#219 合併後各沒過一項）
//   假的 AI 看的是網站給的時間，所以人會跟著停。三種停法都要管：整個網頁停住（計時器沒有每 20 毫秒跳一次）；
//     網頁沒停、鏡頭的畫面沒送來（Linux 的 WebKit 電腦忙的時候一半是這種）；網頁、鏡頭都沒停，AI 的背景執行緒停住（12/27，#221 的 Safari：
//     「每一下都到位」少一句，AI_FREEZE=900 重現得出來），送出去的那一格過 0.1 秒還沒回來，就等它。最多等 3 秒，再久當作真的壞掉
//   中間有人看過碼表就從那裡接下去，時間不會倒退
//   停掉幾毫秒記在 window.__paused。真的停很久時網站怎麼辦（超過 1.5 秒，那一下作廢），在 tests/analysis.test.mjs 考
const STEADY = `
  const MOST = 100, real = performance.now.bind(performance), paused = window.__paused = [];
  let lost = 0, beat = null, told = 0, frame = null;
  const waits = new Map();   // 在等 AI 的每一格：[開始等時網站的時間, 真的時間, 在 paused 的第幾個]
  const skip = ms => { lost += ms; paused.push(Math.round(ms)); };
  const look = () => {
    const t = real();
    if (beat !== null) {
      if (t - beat > MOST) skip(t - beat - MOST);
      beat = t;
      for (const [key, w] of waits) {
        const over = t - lost - w[0] - MOST;
        if (t - w[1] > 3000) waits.delete(key);
        else if (over > 0) { lost += over; w[2] ??= paused.push(0) - 1; paused[w[2]] += over; }
      }
    }
    return Math.max(told, t - lost);
  };
  const ask = key => waits.set(key, [look(), real(), null]), answered = key => { look(); waits.delete(key); };
  // 送一格給 AI：先抓畫面（createImageBitmap），再交給背景執行緒（js/ai/pose.js、yolo.js 的 detect），結果回來才算完
  const grab = window.createImageBitmap && window.createImageBitmap.bind(window), post = Worker.prototype.postMessage;
  if (grab) window.createImageBitmap = (source, ...more) => {
    if (!(source instanceof HTMLVideoElement && source.srcObject)) return grab(source, ...more);
    const key = {};
    ask(key);
    const done = grab(source, ...more), end = () => setTimeout(() => answered(key), 0);
    done.then(end, end);
    return done;
  };
  Worker.prototype.postMessage = function (m, ...more) {
    if (m && m.type === 'detect') {
      const key = {};
      ask(key);
      this.addEventListener('message', function back(e) {
        if (!e.data || e.data.id !== m.id || !/^(result|detect-error)$/.test(e.data.type)) return;
        this.removeEventListener('message', back);
        answered(key);
      });
    }
    return post.call(this, m, ...more);
  };
  Performance.prototype.now = () => (told = look());
  setInterval(look, 20);
  const raf = window.requestAnimationFrame.bind(window), rvfc = HTMLVideoElement.prototype.requestVideoFrameCallback;
  window.requestAnimationFrame = f => raf(t => f(t - lost));
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (f) {
    return rvfc.call(this, (t, info) => {
      if (beat !== null && this.srcObject) {
        const t = look();
        if (frame !== null && t - frame > MOST) skip(t - Math.max(told, frame + MOST));
        frame = look();
      }
      f(t - lost, info);
    });
  };
  const cameraOn = () => { beat = real(); frame = null; };`;

// 假鏡頭（640×480；手機直拿 480×640）、假的講話（記下講了什麼，在 window.__said）；錄製前不倒數
// 每一下的提示（#repToast，2.5 秒就收起來）：出現時記下第幾下、做錯了什麼、相似度（12/22 起分成三行，接起來）、AI 判斷那一行（11/7）、和規則不一樣（藍色）、提示的左右邊，在 window.__toasts
const INIT = `(() => {${STEADY}
  try { localStorage.setItem('recordCountdown', '0'); } catch (e) {}${BROWSER === 'webkit' ? VIDEO_AS_CAMERA : ''}
  // Playwright 的 WebKit 一定是私密瀏覽（12/28，js/platform/private.js）：平常的測試當作一般的分頁，要考私密瀏覽的設 window.__private
  const openDb = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (name, ...more) {
    if (name === 'private-check' && !window.__private) throw new Error('當作一般的分頁');
    return openDb.call(this, name, ...more);
  };
  const seen = window.__fakeSeen = [];
  new BroadcastChannel('fake-seen').onmessage = e => seen.push(e.data);
  // 改在原型上（12/26）：WebKit 沒有人用 navigator.mediaDevices 時會把它收掉、下次再做一個新的，直接改在它身上會不見
  MediaDevices.prototype.getUserMedia = async () => {
    cameraOn();
    const [w, h] = window.__tall ? [480, 640] : [640, 480];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); let n = 0;
    const draw = () => { g.fillStyle = '#5a88b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8eef5'; g.fillRect(w / 2 - 120 + (n++ % 20), h / 8, 160, h * 0.75); };
    draw(); setInterval(draw, 33);
    return c.captureStream(30);
  };
  const said = window.__said = [];
  const synth = { speaking: false, pending: false, getVoices: () => [{ lang: 'zh-TW', name: 'fake-zh' }], addEventListener() {},
    speak(u) { said.push(u.text); setTimeout(() => { if (u.onend) u.onend({}); }, 200); }, cancel() {} };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; this.volume = 1; this.lang = ''; this.voice = null; this.rate = 1; };
  const toasts = window.__toasts = [];
  document.addEventListener('DOMContentLoaded', () => {
    const toast = document.getElementById('repToast');
    if (!toast) return;
    new MutationObserver(() => {
      if (toast.hidden) return;
      const line = toast.querySelector('.ai-toast'), box = toast.getBoundingClientRect(), record = toast.querySelector('.record-toast');
      toasts.push({ record: record ? record.textContent : null, text: [...toast.querySelectorAll('.t-main, .t-err, .t-more')].map(x => x.textContent).join(''), ai: line ? line.textContent : null, differ: !!line && line.classList.contains('ai-differ'), left: box.left, right: box.right });
    }).observe(toast, { childList: true });
  });
})();`;

// 假的 Firebase（10/31，AI 教練）：網站向 gstatic 要 firebase-app.js、firebase-ai.js 時給假的；
// Gemini 怎麼回答看 window.__fakeAI（{ reply: '…' }、{ error: { code } }、{ hang: true }），送出去的話記在 window.__aiPrompts
const FAKE_FIREBASE = {
    'firebase-app.js': `const apps = [];
export const getApps = () => apps;
export const getApp = name => apps.find(a => a.name === name);
export function initializeApp(options, name = '[DEFAULT]') { const app = { name, options }; apps.push(app); return app; }`,
    // 雲端同步（11/1，成長曲線讀雲端的紀錄）：匿名登入、Firestore 只做網站用到的幾個；
    // window.__fakeCloud：{ docs: [雲端上的每一筆] }、{ error: 'unavailable' }、{ hang: true }；上傳的記在 window.__cloudWrites，讀的記在 window.__cloudReads
    'firebase-auth.js': `export function getAuth() { return window.__fakeAuth = window.__fakeAuth || { currentUser: null, authStateReady: async () => {} }; }
export async function signInAnonymously(auth) { auth.currentUser = { uid: 'fake-uid' }; return { user: auth.currentUser }; }
export function connectAuthEmulator() {}`,
    'firebase-firestore.js': `const how = () => window.__fakeCloud || {};
export const getFirestore = app => ({ app });
export function connectFirestoreEmulator() {}
export const collection = (db, ...path) => ({ path: path.join('/') });
export const doc = (db, ...path) => ({ path: path.join('/') });
export const limit = n => ({ limit: n });
export const orderBy = (field, dir) => ({ orderBy: field, dir });
export const query = (ref, ...parts) => ({ path: ref.path, parts });
export const serverTimestamp = () => ({ server: true });
export async function setDoc(ref, data) { (window.__cloudWrites = window.__cloudWrites || []).push({ path: ref.path, data }); }
export async function getDocs(q) {
    (window.__cloudReads = window.__cloudReads || []).push(q.path);
    if (how().hang) return new Promise(() => {});
    if (how().error) throw Object.assign(new Error('fake ' + how().error), { code: how().error });
    const docs = (how().docs || []).map(d => ({ data: () => d, ref: {} }));
    return { docs, empty: !docs.length, size: docs.length };
}
export function writeBatch() { return { delete() {}, async commit() {} }; }`,
    // App Check（11/17）：記下網站用哪一把金鑰、替哪一個 app 設定（真的會載入 reCAPTCHA、向 Google 換通行證）
    'firebase-app-check.js': `export class ReCaptchaEnterpriseProvider { constructor(siteKey) { this.siteKey = siteKey; } }
export function initializeAppCheck(app, options) {
    (window.__appCheck = window.__appCheck || []).push({ app: app.name, siteKey: options.provider.siteKey, auto: options.isTokenAutoRefreshEnabled });
    return { app };
}
export async function getToken() {
    window.__appCheckTokens = (window.__appCheckTokens || 0) + 1;
    const how = window.__fakeAppCheck || {};
    if (how.hang) return new Promise(() => {});   // reCAPTCHA 載不到（被擋廣告的外掛擋住）：一直等
    if (how.error) throw Object.assign(new Error('fake App Check error'), { code: 'appCheck/fetch-status-error' });
    return { token: 'fake-app-check-token' };
}`,
    'firebase-ai.js': `export class GoogleAIBackend {}
export const getAI = (app, options) => ({ app, options });
export function getGenerativeModel(ai, params) {
    return {
        async generateContent(prompt) {
            (window.__aiPrompts = window.__aiPrompts || []).push({ prompt, model: params.model });
            const how = window.__fakeAI || {};
            if (how.hang) return new Promise(() => {});
            if (how.error) throw Object.assign(new Error(how.error.message || 'fake'), how.error);
            return { response: { text: () => how.reply } };
        }
    };
}`
};

const CDNS = ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@*/**', 'https://unpkg.com/@mediapipe/tasks-vision@*/**'];
const LITERT_CDNS = ['https://cdn.jsdelivr.net/npm/@litertjs/core@*/**', 'https://unpkg.com/@litertjs/core@*/**'];
const MODEL = 'https://storage.googleapis.com/mediapipe-models/**';

// 一個瀏覽環境（等於一個乾淨的瀏覽器分頁）：假 AI 播 frames；errors 收集網頁的程式錯誤
// 擋在整個環境上（context.route），Service Worker 發出的請求也攔得到
// yoloOthers：假的 YOLO 畫面裡另外站著的人（fakeLiteRt 的 others，11/22）；yoloGpu：假的 GPU（fakeLiteRt 的 gpu，11/27）
// yoloFrames：假的 YOLO 改播這一串（12/5，模型對照測「YOLO 中間漏數一下」）；沒給就和 MediaPipe 播同一串 frames
// offline（12/26）：這個測試要斷網（cutNetwork）；tall（12/26）：鏡頭是手機直拿的 480×640
export async function open(browser, frames, { width = 1280, height = 900, mobile = false, yoloOthers = [], yoloGpu = null, yoloFrames = null, offline = false, tall = false, stuck = null } = {}) {
    // Safari 核心（12/26）：離線功能（Service Worker）自己去抓的檔案，Playwright 攔不到（只有 Chromium 攔得到），假的 AI 送不進去，
    //   會變成真的連到外面。平常就不裝離線功能；要斷網的測試（offline）照樣裝，但是外面的網址一律連不到（proxy 指到沒有人的地方），所以沒有 AI
    const real = BROWSER === 'webkit' && offline;
    const context = await browser.newContext({
        viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
        ...(BROWSER === 'webkit' && !offline ? { serviceWorkers: 'block' } : {}), ...(real ? { proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1' } } : {})
    });
    const page = await context.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    // 整個網頁程式不見了（12/26）：不是網頁的程式錯誤，測試只會寫「page, context or browser has been closed」，這裡說清楚
    page.on('crash', () => console.log('瀏覽器自己當掉了：' + page.url()));
    // 等幾毫秒：照網站的碼表算（12/26，STEADY），等的時候電腦停住多久就多等多久。
    //   不然測試等了 9.5 秒，網站只過了 7.7 秒，還不到「沒有看到人」該出來的時候
    const wait = page.waitForTimeout.bind(page), stopped = () => page.evaluate(() => (window.__paused || []).reduce((a, b) => a + b, 0)).catch(() => 0);
    page.waitForTimeout = async ms => {
        let seen = await stopped();
        for (let left = ms; left > 0;) {
            await wait(left);
            const now = await stopped();
            left = now - seen;
            seen = now;
        }
    };
    // 等到某件事的上限放寬 3 倍：電腦慢到每秒不到 10 格時，網站的時間也走得慢，40 秒的動作要更久才做完（只有真的壞掉時會多等）
    const until = page.waitForFunction.bind(page);
    page.waitForFunction = (f, arg, options = {}) => until(f, arg, { ...options, timeout: (options.timeout || 30000) * 3 });
    if (tall) await context.addInitScript('window.__tall = true;');
    await context.addInitScript(INIT);
    if (real) return { context, page };
    for (const cdn of CDNS) {
        await context.route(cdn, route => {
            const file = new URL(route.request().url()).pathname.split('/').pop();
            const headers = { 'Access-Control-Allow-Origin': '*' };
            if (file === 'vision_bundle.mjs') return route.fulfill({ body: fakeModule(frames, stuck), contentType: 'text/javascript', headers });
            if (file === 'vision_bundle.js') return route.fulfill({ body: fakeWorkerScript(frames, stuck), contentType: 'text/javascript', headers });
            return route.fulfill({ status: 404, headers });
        });
    }
    await context.route(MODEL, route => route.fulfill({ body: 'fake-model', contentType: 'application/octet-stream', headers: { 'Access-Control-Allow-Origin': '*' } }));
    // YOLO（11/21）：AI 引擎給幾個位元組（假的 LiteRT.js 不用它）、模型檔也是；LiteRT.js 換成假的
    for (const cdn of LITERT_CDNS) {
        await context.route(cdn, route => route.fulfill({ body: 'fake-engine', contentType: 'application/octet-stream', headers: { 'Access-Control-Allow-Origin': '*' } }));
    }
    await context.route('**/models/yolo/*.tflite*', route => route.fulfill({ body: 'fake-model', contentType: 'application/octet-stream' }));
    await context.route('**/vendor/litertjs/litert-core.js*', route => route.fulfill({ body: fakeLiteRt(yoloFrames || frames, yoloOthers, yoloGpu), contentType: 'text/javascript' }));
    await context.route('https://www.gstatic.com/firebasejs/**', route => {
        const file = new URL(route.request().url()).pathname.split('/').pop();
        const body = Object.prototype.hasOwnProperty.call(FAKE_FIREBASE, file) ? FAKE_FIREBASE[file] : null;
        return body ? route.fulfill({ body, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' } }) : route.fulfill({ status: 404 });
    });
    // FREEZE=900 npm run test:browser：每 5 秒整個停住 900 毫秒（12/26）。GitHub 的電腦會突然停一下，和一直很慢不一樣（用 Date.now 等，網站的碼表才不知道）
    if (process.env.FREEZE) await context.addInitScript(`setInterval(() => { for (const until = Date.now() + ${Number(process.env.FREEZE)}; Date.now() < until;); }, 5000);`);
    // SLOW_CPU=6 npm run test:browser：把網頁調慢 6 倍（12/25）。GitHub 的電腦有時候很慢，跟時間有關的測試先在自己的電腦這樣試
    if (process.env.SLOW_CPU) {
        const cdp = await context.newCDPSession(page), setOffline = context.setOffline.bind(context);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW_CPU) });
        // 多開的這條連線不知道測試斷了網，重新整理以後 navigator.onLine 會變回 true：斷網的時候兩條都要說
        await cdp.send('Network.enable');
        context.setOffline = async offline => {
            await setOffline(offline);
            await cdp.send('Network.emulateNetworkConditions', { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
        };
    }
    return { context, page };
}

// 電腦停住過幾毫秒，最久的在前面（已經從網站的碼表扣掉，見 STEADY）
const freezes = page => page.evaluate(() => window.__paused.map(Math.round).sort((a, b) => b - a));

// 等不到的時候說清楚當下的樣子（12/26）：GitHub 的機器上才會發生的，光寫「逾時」看不出是少數一下、鏡頭停住，還是電腦太慢
async function stuck(page) {
    const now = await page.evaluate(() => ({ reps: document.getElementById('hudReps').textContent, status: document.getElementById('poseStatus').textContent,
        toasts: (window.__toasts || []).map(t => t.text), video: [...document.querySelectorAll('video')].map(v => v.currentTime.toFixed(1) + '秒' + (v.paused ? '（停）' : '')) }));
    const used = await usedFrames(page), gaps = await freezes(page);
    return '畫面上 ' + now.reps + '；提示：' + (now.toasts.join('｜') || '沒有') + '；狀態「' + now.status + '」；看了 ' + used.length + ' 格，最後是第 ' + (used.length ? used[used.length - 1][0] : '—')
        + ' 格；電腦停住（毫秒）：' + (gaps.slice(0, 5).join('、') || '沒有') + '；影片 ' + now.video.join('、');
}

// 選好動作、開鏡頭、等假 AI 播完（done：網頁裡的判斷式，例如次數到 6），再按「結束」回首頁看總結
//   beforeStop：按「結束」前要做的事（例如斷網，10/31 保養：看總結時沒有網路）
export async function workout(page, base, id, done, { settle = 1500, beforeStop = null } = {}) {
    await page.goto(base + 'index.html?workout=' + id);
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
    await page.waitForFunction(done, null, { timeout: 120000 }).catch(async err => { throw new Error('等不到：' + done + '。' + await stuck(page), { cause: err }); });
    await page.waitForTimeout(settle);
    const [slow] = await freezes(page);
    if (slow > 700) console.log('電腦停住過 ' + slow + ' 毫秒：' + id);
    if (beforeStop) await beforeStop();
    await page.click('#stopBtn');
    await page.waitForFunction(() => !document.getElementById('summary').hidden, null, { timeout: 10000 });
}

// 收起一層之後，瀏覽紀錄多放的那一格是晚一點才退掉的（js/ui/back.js）：等它退好再做下一件事，
// 不然馬上重新整理、換頁會和「退一格」打架（net::ERR_ABORTED；真人沒有這麼快）
export const settled = page => page.waitForFunction(() => !history.state, null, { timeout: 5000 });
// 反過來：開著一層時要重新整理，先等多放的那一格放好。12/22 在 GitHub 的機器上失敗過一次：關掉又打開、30 毫秒內就重新整理，
//   重新整理和「放一格」撞在一起，網頁載入後退掉那一格會退到網站外面（在這裡重現 6 次有 1 次；放好之後 0 次）
export const layered = page => page.waitForFunction(() => !!history.state && history.state.layer > 0, null, { timeout: 5000 });

// 「設定」那一層（12/22，js/ui/settings-screen.js）：打開、做事（act）、按「完成」收起來
export async function settings(page, act) {
    if (!(await page.isVisible('#settingsScreen'))) await page.click('#navSettings');
    await act();
    if (await page.isVisible('#settingsScreen')) {
        await page.click('#settingsDone');
        await settled(page);
    }
}

// 按鏡頭畫面工具列的按鈕：手機直拿時編號、數據、全螢幕收在「更多」裡（12/22，js/ui/tool-menu.js），看不到就先打開
export async function tool(page, selector) {
    if (!(await page.isVisible(selector))) await page.click('#moreBtn');
    await page.click(selector);
}

// 成績單（12/22，js/ui/result-screen.js）蓋在首頁上面：要用首頁的東西（運動紀錄、成長曲線、設定）之前先按「完成」
export async function closeCard(page) {
    if (!(await page.isVisible('#resultScreen'))) return;
    await page.click('#rsDone');
    await settled(page);
}
// 成績單的詳細分析一列一列收著：點開那一列（id：rowReps、rowCoach、rowAi…），已經打開就不動
export async function openRow(page, id) {
    if (!(await page.evaluate(x => document.getElementById(x).open, id))) await page.click('#' + id + ' > summary');
}

// 「這次運動」的內容：總結每一行、流暢度、穩定度、AI 判斷（11/7）、每一下的表格
export function summary(page) {
    return page.evaluate(() => {
        const text = id => { const el = document.getElementById(id); return el && !el.hidden ? el.textContent : ''; };
        return {
            lines: [...document.querySelectorAll('#summaryLines li')].map(li => li.textContent),
            fluency: text('fluencyBox'),
            stability: text('stabilityBox'),
            ai: text('aiSummaryBox'),
            head: [...document.querySelectorAll('#repChart .rep-table thead th')].map(th => th.textContent),
            rows: [...document.querySelectorAll('#repChart .rep-table tbody tr')].map(tr => [...tr.children].map(td => td.textContent))
        };
    });
}

// 假的語音辨識：瀏覽器的 SpeechRecognition、webkitSpeechRecognition 換成這個；start 之後才聽得到
export const FAKE_RECOGNITION = () => {
    const recs = window.__recs = [];
    window.__listening = 0;
    class FakeRecognition {
        constructor() {
            this.started = false;
            this.onresult = this.onerror = this.onend = null;
            recs.push(this);
        }
        start() {
            if (this.started) throw new Error('InvalidStateError');
            this.started = true;
            window.__listening++;
        }
        stop() { this.end(); }
        abort() { this.end(); }
        end() {
            this.started = false;
            setTimeout(() => { if (this.onend) this.onend(); }, 0);
        }
    }
    // 新版 Chrome 也有不加 webkit 的 SpeechRecognition（網站先用它）：兩個名字都換成假的
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeRecognition;
    const live = () => [...recs].reverse().find(r => r.started);
    window.__hear = (...texts) => {
        const r = live();
        if (!r || !r.onresult) return false;
        const result = texts.map(transcript => ({ transcript, confidence: 0.9 }));
        result.isFinal = true;
        r.onresult({ resultIndex: 0, results: [result] });
        return true;
    };
    // 出錯：和真的一樣，出錯之後這一次聽就結束了（onerror 之後 onend）
    window.__recError = code => {
        const r = live();
        if (!r) return;
        if (r.onerror) r.onerror({ error: code });
        r.end();
    };
};
