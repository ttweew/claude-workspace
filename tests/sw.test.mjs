// Service Worker（sw.js）：AI 檔案存進手機之前核對指紋（11/17 大翻查）
// sw.js 是給瀏覽器的一般程式（不是模組），這裡用 vm 在假的環境裡跑：假的 caches、fetch，真的 crypto（Node 內建）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const SOURCE = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const SCOPE = 'https://example.github.io/claude-workspace/';
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/';
const sha = text => createHash('sha256').update(text).digest('hex');

// 跑一份 sw.js：source 可以換掉清單裡的指紋（測試用的假檔案才對得上）
// 回傳 { fetchEvent(url, body)：模擬網頁要一個檔案，回傳 { response, stored（存了哪些）}, list：指紋清單 }
function load(source = SOURCE) {
    const handlers = {};
    const stores = new Map();   // 快取名稱 → Map(網址 → 內容)
    const headers = new Map();  // 「快取名稱 網址」→ 存檔時的標頭（哪一版寫在裡面）
    const caches = {
        async open(name) {
            if (!stores.has(name)) stores.set(name, new Map());
            const m = stores.get(name);
            return { async put(key, res) { headers.set(name + ' ' + key, new Headers(res.headers)); m.set(String(key), await res.text()); } };
        },
        // 存過的才找得到（12/27，GitHub 忙線時用存的）；AI 檔案照舊當作沒存過：每次都看它怎麼下載、怎麼存
        async match(key, { cacheName }) {
            const text = cacheName.startsWith('site-files-') && stores.has(cacheName) ? stores.get(cacheName).get(String(key)) : undefined;
            return text === undefined ? undefined : new Response(text, { headers: headers.get(cacheName + ' ' + key) });
        },
        async keys() { return [...stores.keys()]; },
        async delete(name) { return stores.delete(name); }
    };
    let body = '', trouble = [], asked = 0;
    const context = vm.createContext({
        self: { addEventListener: (type, fn) => { handlers[type] = fn; }, registration: { scope: SCOPE }, clients: { claim: async () => {} }, skipWaiting() {} },
        caches, crypto: globalThis.crypto, Response, Request, Headers, URL, console: { warn() {} },
        setTimeout: f => setTimeout(f, 0),      // 隔多久再要一次：測試不用真的等
        fetch: async () => {
            asked++;
            const t = trouble.shift();
            if (t === 'cut') throw new TypeError('Failed to fetch');
            return new Response(t ? '忙線' : body, { status: t || 200 });
        }
    });
    vm.runInContext(source, context);
    return {
        list: vm.runInContext('AI_SHA256', context),
        cacheName: vm.runInContext('AI_CACHE', context),
        saved() {
            const out = {};
            for (const [name, m] of stores) out[name] = Object.fromEntries(m);
            return out;
        },
        // fails：接下來幾次要檔案時出的事，503、404 這種代號，或 'cut'（斷線）；用完就照常給 text
        async fetchEvent(url, text, { refuseWait = false, fails = [] } = {}) {
            body = text;
            trouble = [...fails];
            asked = 0;
            const waits = [];
            let responded = null;
            const waitUntil = p => { if (refuseWait) throw new Error('InvalidStateError'); waits.push(p); };
            handlers.fetch({ request: new Request(url), respondWith: p => { responded = p; }, waitUntil });
            const response = await responded;
            const got = await response.text();
            await Promise.all(waits);
            const saved = {};
            for (const [name, m] of stores) saved[name] = Object.fromEntries(m);
            return { got, saved, waited: waits.length, status: response.status, asked };
        }
    };
}

test('指紋清單：每個 MediaPipe 檔案、兩個骨架模型都有，格式是 64 個 16 進位字', () => {
    const { list, cacheName } = load();
    // config.js 的兩個模型（MODELS 的 name）
    const config = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
    const models = [...config.matchAll(/name: '(pose_landmarker_\w+)'/g)].map(m => m[1] + '.task');
    assert.deepEqual(models.sort(), ['pose_landmarker_full.task', 'pose_landmarker_lite.task']);
    for (const name of [...models, 'vision_bundle.mjs', 'vision_bundle.js', 'vision_wasm_internal.js', 'vision_wasm_internal.wasm',
        'vision_wasm_nosimd_internal.js', 'vision_wasm_nosimd_internal.wasm']) {
        assert.match(list[name] || '', /^[0-9a-f]{64}$/, name);
    }
    // 換了核對方式，快取名字也要換：以前沒核對過的不能留著用
    assert.notEqual(cacheName, 'ai-files-v1');
});

test('YOLO（11/21）：LiteRT 引擎的四個檔案、config.js 的每個模型檔都有指紋；模型檔和 AI 檔案一樣先用存起來的', async () => {
    const { list } = load();
    const config = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
    const files = [...config.matchAll(/path: 'models\/yolo\/([a-z0-9-]+\.tflite)'/g)].map(m => m[1]);
    assert.equal(files.length, 2);
    for (const name of [...files, 'litert_wasm_internal.js', 'litert_wasm_internal.wasm', 'litert_wasm_compat_internal.js', 'litert_wasm_compat_internal.wasm']) {
        assert.match(list[name] || '', /^[0-9a-f]{64}$/, name);
    }
    // 放在網站裡的模型檔：指紋和檔案一模一樣
    for (const name of files) {
        const body = readFileSync(new URL('../models/yolo/' + name, import.meta.url));
        assert.equal(createHash('sha256').update(body).digest('hex'), list[name], name);
    }
    // 模型檔：指紋對才存進 AI 檔案；不是 .tflite（例如 README）照網站檔案處理
    const text = 'fake-model';
    const source = SOURCE.replace(list[files[0]], sha(text));
    const sw = load(source);
    const hit = await sw.fetchEvent(SCOPE + 'models/yolo/' + files[0] + '?retry=1', text);
    assert.equal(hit.got, text);
    assert.deepEqual(Object.keys(hit.saved[sw.cacheName] || {}), [SCOPE + 'models/yolo/' + files[0]]);
    const readme = await load().fetchEvent(SCOPE + 'models/yolo/README.md', '# x');
    assert.equal(Object.keys(readme.saved).some(name => name.startsWith('ai-files-')), false);
    // LiteRT 引擎從兩個下載來源來都算 AI 檔案
    const engine = 'engine-bytes';
    const src2 = SOURCE.replace(list['litert_wasm_internal.wasm'], sha(engine));
    for (const base of ['https://cdn.jsdelivr.net/npm/@litertjs/core@2.6.0/wasm/', 'https://unpkg.com/@litertjs/core@2.6.0/wasm/']) {
        const sw2 = load(src2);
        const r = await sw2.fetchEvent(base + 'litert_wasm_internal.wasm', engine);
        assert.deepEqual(Object.keys(r.saved[sw2.cacheName] || {}), [base + 'litert_wasm_internal.wasm'], base);
    }
});

test('AI 檔案：指紋對才存；不對的照樣交給網頁、但不存；不在清單上的也不存', async () => {
    const good = 'console.log("真的檔案")';
    const sw = load(SOURCE.replace(/'vision_bundle\.mjs': '[0-9a-f]{64}'/, "'vision_bundle.mjs': '" + sha(good) + "'"));
    const url = CDN + 'vision_bundle.mjs';

    const ok = await sw.fetchEvent(url, good);
    assert.equal(ok.got, good);
    assert.equal(ok.saved[sw.cacheName][url], good, '指紋對：存起來');
    assert.ok(ok.waited >= 1, '存檔要用 waitUntil 撐住');

    const sw2 = load(SOURCE.replace(/'vision_bundle\.mjs': '[0-9a-f]{64}'/, "'vision_bundle.mjs': '" + sha(good) + "'"));
    const bad = await sw2.fetchEvent(url, 'alert("被改過")');
    assert.equal(bad.got, 'alert("被改過")', '這一次照樣交給網頁（和沒有 Service Worker 時一樣）');
    assert.equal((bad.saved[sw2.cacheName] || {})[url], undefined, '指紋不對：不存');

    const sw3 = load();
    const unknown = await sw3.fetchEvent(CDN + 'vision_bundle.mjs.map', '{}');
    assert.equal(unknown.got, '{}');
    assert.equal((unknown.saved[sw3.cacheName] || {})[CDN + 'vision_bundle.mjs.map'], undefined, '不在清單上：不存');

    // 重試時網址加的 ?retry=N 存檔時拿掉（指紋照樣核對）
    const sw4 = load(SOURCE.replace(/'vision_bundle\.mjs': '[0-9a-f]{64}'/, "'vision_bundle.mjs': '" + sha(good) + "'"));
    const retry = await sw4.fetchEvent(url + '?retry=2', good);
    assert.equal(retry.saved[sw4.cacheName][url], good);
});

test('瀏覽器不讓呼叫 waitUntil 時：檔案照樣給網頁、照樣存', async () => {
    const good = 'console.log("真的檔案")';
    const sw = load(SOURCE.replace(/'vision_bundle\.mjs': '[0-9a-f]{64}'/, "'vision_bundle.mjs': '" + sha(good) + "'"));
    const r = await sw.fetchEvent(CDN + 'vision_bundle.mjs', good, { refuseWait: true });
    assert.equal(r.got, good);
    await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(sw.saved()[sw.cacheName][CDN + 'vision_bundle.mjs'], good);
});

test('網站自己的檔案：照舊存（去掉 ?v= 版本號），存檔也用 waitUntil 撐住', async () => {
    const sw = load();
    const r = await sw.fetchEvent(SCOPE + 'js/pages/main.js?v=1a2b3c4d', 'export {}');
    assert.equal(r.got, 'export {}');
    assert.equal(r.saved['site-files-v1'][SCOPE + 'js/pages/main.js'], 'export {}');
    assert.ok(r.waited >= 1);
});

// GitHub 忙線（12/27）：正式網站的檢查遇到一次 503。首頁 160 個檔案少一個，整頁就不能動
test('GitHub 忙線一兩次：隔一下再要，拿到就照常給、照常存', async () => {
    const url = SCOPE + 'js/analysis/view.js?v=bbbb2222', key = SCOPE + 'js/analysis/view.js';
    for (const fails of [[503], [503, 502]]) {
        const sw = load(), r = await sw.fetchEvent(url, '新版', { fails });
        assert.deepEqual([r.got, r.status, r.asked, r.saved['site-files-v1'][key]], ['新版', 200, fails.length + 1, '新版'], String(fails));
    }
    // 一直忙線、也沒存過：照實把 503 交給網頁（load-guard.js 會說出來），忙線的內容不能存
    const sw = load(), r = await sw.fetchEvent(url, '新版', { fails: [503, 503, 503, 503] });
    assert.deepEqual([r.status, r.asked, r.saved['site-files-v1']], [503, 3, undefined]);
    // 找不到檔案（404）不是忙線：不用再要
    const lost = await load().fetchEvent(url, '新版', { fails: [404] });
    assert.deepEqual([lost.status, lost.asked], [404, 1]);
});

test('GitHub 忙線、存過同一版：馬上用存的；存的是舊版就不用（新網頁配舊程式會壞）；斷網時不管哪一版都用', async () => {
    const sw = load(), at = v => SCOPE + 'js/pages/main.js?v=' + v, busy = [503, 503, 503, 503];
    await sw.fetchEvent(at('aaaa1111'), '舊版');
    const same = await sw.fetchEvent(at('aaaa1111'), '不會拿到', { fails: busy });
    assert.deepEqual([same.got, same.status, same.asked], ['舊版', 200, 1]);
    const other = await sw.fetchEvent(at('bbbb2222'), '不會拿到', { fails: busy });
    assert.deepEqual([other.got, other.status, other.asked], ['忙線', 503, 3]);
    assert.equal((await sw.fetchEvent(at('bbbb2222'), '', { fails: ['cut'] })).got, '舊版');
    // 以前存的、沒記是哪一版：忙線時不用
    const old = load(SOURCE.replace('if (version) headers.set(VERSION, version);', ''));
    await old.fetchEvent(at('aaaa1111'), '舊版');
    assert.equal((await old.fetchEvent(at('aaaa1111'), '', { fails: busy })).status, 503);
});

test('網頁自己（沒有版本號）忙線：先再要兩次，還是不行才用上次存的', async () => {
    const sw = load(), url = SCOPE + 'index.html';
    await sw.fetchEvent(url, '上次的首頁');
    const once = await sw.fetchEvent(url, '現在的首頁', { fails: [503] });
    assert.deepEqual([once.got, once.asked], ['現在的首頁', 2]);
    const down = await sw.fetchEvent(url, '不會拿到', { fails: [503, 503, 503] });
    assert.deepEqual([down.got, down.status, down.asked], ['現在的首頁', 200, 3]);
    // 隔一下再要的時候斷線：一樣用存的
    assert.equal((await sw.fetchEvent(url, '', { fails: [503, 'cut'] })).got, '現在的首頁');
});
