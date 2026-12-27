// Service Worker：把 AI 檔案存在手機裡，第二次打開不用再下載，沒有網路也能用
//
// 兩種檔案、兩種做法：
//   1. AI 檔案（MediaPipe 程式、AI 引擎、骨架模型；11/21 起還有 YOLO 的 LiteRT 引擎和模型檔）：版本固定、內容不會變，又很大（約 18 MB）
//      → 先用存起來的；沒有才下載，下載完整後存起來
//   2. 網站自己的檔案（網頁、程式、樣式）：可能隨時更新
//      → 有網路一定抓最新的（和沒有這個檔案時完全一樣）；只有斷網、GitHub 忙線時才用上次存的
// 其他所有請求（鏡頭、別的網站）完全不經手
//
// 網址加 ?sw=0 打開一次，會移除這個 Service Worker 和存起來的檔案（js/platform/offline.js）

// AI 檔案的版本變了（config.js 換 MediaPipe 版本）就換名字，舊的會被清掉
// v2（11/17 大翻查）：開始核對檔案指紋；以前（v1）沒核對過就存的全部清掉，重新下載一次（約 18 MB）
const AI_CACHE = 'ai-files-v2';
const SITE_CACHE = 'site-files-v1';
const AI_FILES = [
    /^https:\/\/cdn\.jsdelivr\.net\/npm\/@mediapipe\/tasks-vision@1\.0\.1\//,
    /^https:\/\/unpkg\.com\/@mediapipe\/tasks-vision@1\.0\.1\//,
    /^https:\/\/storage\.googleapis\.com\/mediapipe-models\/pose_landmarker\//,
    // YOLO（11/21）：LiteRT.js 的 AI 引擎（js/config.js 的 LITERT_URLS）
    /^https:\/\/cdn\.jsdelivr\.net\/npm\/@litertjs\/core@2\.6\.0\/wasm\//,
    /^https:\/\/unpkg\.com\/@litertjs\/core@2\.6\.0\/wasm\//
];
// YOLO 的模型檔放在網站自己的 models/yolo/（11/21）：檔案大（12～21 MB）、內容不會變（換模型就換檔名），
// 和 AI 檔案一樣先用存起來的、核對指紋才存，不用每次打開都問一次伺服器
function isAiFile(url) {
    if (AI_FILES.some(pattern => pattern.test(url))) return true;
    const models = new URL('models/yolo/', self.registration.scope).href;
    return url.startsWith(models) && new URL(url).pathname.endsWith('.tflite');
}

// AI 檔案的指紋（SHA-256）：存進手機之前先核對，內容和下面一模一樣才存（11/17 大翻查）
// 為什麼：AI 檔案存起來之後，之後每次打開（包括沒網路時）都直接用存的；萬一某一次下載到被改過、壞掉的檔案
//   （下載來源被入侵、中間出錯），沒核對就會一直用下去。核對不對的這一次照樣交給網頁（和沒有這個檔案時一樣），只是不存
// 怎麼來的：npm 上 @mediapipe/tasks-vision@1.0.1 套件裡的檔案（jsDelivr、unpkg 兩個來源給的就是這個套件的檔案），
//   骨架模型是 Google 下載網址上的檔案（11/17 下載下來核對過，和回歸測試用的複本一樣）
// 換 MediaPipe 版本或模型時要重算（sha256sum 每個檔案），不然新的檔案都不會存（還是能用，只是每次都要重新下載）
const AI_SHA256 = {
    'vision_bundle.mjs': 'd885630c297c0b20b1fe86096cb06291c4c8080876f27852e724f24ac603713f',
    'vision_bundle.js': '98db72469ffb176f5e9f2687be0f70783893aca681f7789c34b872b0a764371a',
    'vision_wasm_internal.js': 'e170ee67dd4e16c1a6fcd8840a206687e5a59b22c20e4a902bc445b095454d73',
    'vision_wasm_internal.wasm': '8da277a733926eacd0474b8704b36742d6ec3231c57a860c5b889dff8f1df886',
    'vision_wasm_module_internal.js': 'da8934057f147b622e82cfb4c0dbd85461c598e268588b5a8ba9ca963a8ff82d',
    'vision_wasm_module_internal.wasm': '2dabd8e23c60984628beb7bb338764c81a08e6837145273f59578684b5d53c1b',
    'vision_wasm_nosimd_internal.js': 'e81d715a3d42cc3373602eb2f7aff795d164934db680e32496b65dab537f9658',
    'vision_wasm_nosimd_internal.wasm': 'a28483cd42e74e855bf5ebdb6b40d9b66a5b49e35e95020bc97669e6822a3192',
    'pose_landmarker_lite.task': '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
    'pose_landmarker_full.task': '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1',
    // YOLO（11/21）：npm 上 @litertjs/core@2.6.0 套件 wasm 資料夾裡的檔案（jsDelivr、unpkg 給的就是這個套件的檔案）；
    // 模型檔是 tools/export-yolo.py 轉出來、放在 models/yolo/ 的檔案（models/yolo/README.md 也有這兩個指紋）
    'litert_wasm_internal.js': '43bc8c66b43e04630337c90edcea16b133a9f543d008e496a1550d3a229bc9ac',
    'litert_wasm_internal.wasm': '13db768de5c7a087517e46a0172c81102a7983bd159e6e47b0a0b933bae60014',
    'litert_wasm_compat_internal.js': 'cffb7bebb9411e2160d711ccff00c3921b0031a66a692f58c25ce8204b7ec541',
    'litert_wasm_compat_internal.wasm': '4190033238e53ec86b832bad4649851ad111025c226c1688cfae20e1f8fe8926',
    'yolo26n-pose-320.tflite': 'dfa42d50081ca40b00e011dc00fdbc38660a0b73eb2cea94c4af1cf01af7f67e',
    'yolo26s-pose-320-w8a32.tflite': '0e10ad8a58bd5301fa38d2ad45db94e538a53e067e01924db959edfab1ad8400'
};

// 網頁要移除離線功能（?sw=0）時會先通知：之後不再存任何檔案（還在下載中的也不存），並清掉已存的
let removed = false;
const OUR_CACHES = name => name.startsWith('ai-files-') || name.startsWith('site-files-');

self.addEventListener('message', event => {
    if (!event.data || event.data.type !== 'remove') return;
    removed = true;
    event.waitUntil(caches.keys().then(names => Promise.all(names.filter(OUR_CACHES).map(name => caches.delete(name)))));
});

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        // 清掉舊版本留下來的（只清自己的，同一個網域下別的程式存的不動）
        for (const name of await caches.keys()) {
            if (OUR_CACHES(name) && name !== AI_CACHE && name !== SITE_CACHE) await caches.delete(name);
        }
        await self.clients.claim();
    })());
});

// 重試時網址後面會加 ?retry=N（避免瀏覽器沿用卡住的下載）；存檔時去掉，重試也能用到存起來的
function aiKey(url) {
    const u = new URL(url);
    u.searchParams.delete('retry');
    return u.href;
}

// 網站檔案的網址後面有版本號 ?v=…；存檔時去掉，每個檔案只留最新的一份，不會越存越多
function siteKey(url) {
    const u = new URL(url);
    u.search = '';
    return u.href;
}

// 存檔時一起記下是哪一版（網址的 ?v=…，發布時加的）：GitHub 忙線時，同一版的才能拿來湊（siteFile）
const VERSION = 'x-site-version';
const versionOf = url => new URL(url).searchParams.get('v');

// 檔案的指紋（SHA-256，16 進位）
async function sha256(body) {
    const digest = await crypto.subtle.digest('SHA-256', body);
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// 存檔交給 event.waitUntil 撐住（回應交給網頁之後，瀏覽器可能就把 Service Worker 停掉，約 9 MB 的 AI 引擎會存到一半）
// 萬一這個瀏覽器在這個時間點不讓呼叫 waitUntil（會丟出錯誤）：照樣存，只是沒撐住；不能因為這樣讓網頁拿不到檔案
function keep(event, promise) {
    try {
        event.waitUntil(promise);
    } catch (err) {
        // promise 照樣在跑
    }
}

// 讀完整個回應再存：下載到一半斷掉的不會存進去
// sha：要核對的指紋（AI 檔案）；不一樣（或不在清單上）就不存。version：網站的檔案是哪一版
async function store(cacheName, key, response, { sha = null, version = null } = {}) {
    try {
        const body = await response.arrayBuffer();
        if (removed) return;
        if (cacheName === AI_CACHE && (!sha || await sha256(body) !== sha)) {
            console.warn('AI 檔案的指紋不對（或不在清單上），不存進手機：', key);
            return;
        }
        const cache = await caches.open(cacheName), headers = new Headers(response.headers);
        if (version) headers.set(VERSION, version);
        await cache.put(key, new Response(body, { status: response.status, statusText: response.statusText, headers }));
    } catch (err) {
        // 存不了（例如空間不夠、無痕模式）也沒關係，下次再下載
    }
}

async function aiFile(event) {
    const request = event.request;
    const key = aiKey(request.url);
    try {
        const hit = await caches.match(key, { cacheName: AI_CACHE });
        if (hit) return hit;
    } catch (err) {
        // 讀不到存起來的檔案：直接下載
    }
    // 背景執行緒用 importScripts 載入 MediaPipe 時，瀏覽器發出的是「不透明」請求（no-cors），內容讀不到、存不起來
    // 這些下載來源本來就允許跨網站讀取，所以改用一般（cors）方式重新請求，存得起來，也一樣能給 importScripts 用
    const response = await fetch(request.mode === 'no-cors' ? new Request(request.url, { mode: 'cors', credentials: 'omit' }) : request);
    if (response.ok && response.type !== 'opaque') {
        const name = new URL(key).pathname.split('/').pop();
        const sha = Object.prototype.hasOwnProperty.call(AI_SHA256, name) ? AI_SHA256[name] : null;
        keep(event, store(AI_CACHE, key, response.clone(), { sha }));
    }
    return response;
}

// GitHub 忙線（回 5xx，12/27 遇到一次）：隔 0.3 秒、再隔 1 秒，各再要一次。首頁有 160 個檔案，少一個整頁就不能動（js/ui/load-guard.js）
const BUSY_WAITS = [300, 1000];

async function siteFile(event) {
    const request = event.request, version = versionOf(request.url);
    const saved = () => caches.match(siteKey(request.url), { cacheName: SITE_CACHE }).catch(() => null);
    // 存的和要的是同一版（網頁自己沒有版本號：存的也沒有就算）：不會拿舊版的程式配新版的網頁
    const same = hit => !!hit && hit.headers.get(VERSION) === version;
    let response, hit;
    try {
        response = await fetch(request);
        for (const wait of BUSY_WAITS) {
            if (response.status < 500) break;
            if (version && same(hit = await saved())) return hit;
            await new Promise(done => setTimeout(done, wait));
            response = await fetch(request);
        }
    } catch (err) {
        // 沒有網路：用上次存的
        if ((hit = await saved())) return hit;
        throw err;
    }
    if (response.status >= 500 && same(hit = await saved())) return hit;
    if (response.ok) keep(event, store(SITE_CACHE, siteKey(request.url), response.clone(), { version }));
    return response;
}

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = request.url;
    if (isAiFile(url)) {
        event.respondWith(aiFile(event));
    } else if (url.startsWith(self.registration.scope)) {
        event.respondWith(siteFile(event));
    }
});
