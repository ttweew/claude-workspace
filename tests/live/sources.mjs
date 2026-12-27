// 網站要從外面下載的檔案，每一個有哪幾個下載來源（12/27，site.mjs 檢查用）
// 檔案清單是 sw.js 的 AI_SHA256（檔名 → 指紋）；網址照 js/config.js 的寫法拼，兩邊改了一邊，tests/live-site.test.mjs 會不過
export const fingerprints = sw => new Map([...sw.matchAll(/^\s*'([\w.-]+)': '([0-9a-f]{64})'/gm)].map(m => [m[1], m[2]]));

// name：檔名；site：網站的網址（最後有 /）；config：js/config.js 的內容
export function sources(name, site, { MEDIAPIPE_URLS, LITERT_URLS, MODELS, YOLO_FILES, modelUrl }) {
    if (name.startsWith('vision_bundle.')) return MEDIAPIPE_URLS.map(u => u + '/' + name);
    if (name.startsWith('vision_wasm_')) return MEDIAPIPE_URLS.map(u => u + '/wasm/' + name);
    if (name.startsWith('litert_wasm_')) return LITERT_URLS.map(u => u + name);
    const model = Object.keys(MODELS).find(key => MODELS[key].name + '.task' === name);
    if (model) return [modelUrl(model)];
    const yolo = Object.values(YOLO_FILES).find(f => f.path.endsWith('/' + name));
    return yolo ? [site + yolo.path] : [];
}

// 發布時每個檔名後面加的版本號（.github/workflows/deploy.yml：commit 的前 8 碼）；沒有就是 ''
export const version = html => (html.match(/\.js\?v=([0-9a-f]{8})"/) || ['', ''])[1];
