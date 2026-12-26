// 只讀：問專案的登入設定，看金鑰認不認得送來的網站
import { FIREBASE_CONFIG as C } from '/home/user/claude-workspace/js/cloud/config.js';
const U = `https://identitytoolkit.googleapis.com/v1/projects?key=${C.apiKey}`;
for (const [name, ref] of [['我們的網站（只有網域）', 'https://ttweew.github.io/'], ['我們的網站（整個網址）', 'https://ttweew.github.io/claude-workspace/'], ['別的網站', 'https://example.com/'], ['別人的 GitHub 網站', 'https://someone-else.github.io/'], ['沒寫從哪裡來', null]]) {
    const r = await fetch(U, { headers: ref ? { Referer: ref } : {} });
    const j = await r.json().catch(() => ({}));
    console.log(r.status, name, '→', r.ok ? '能用' : String(j?.error?.message || '').slice(0, 90));
}
