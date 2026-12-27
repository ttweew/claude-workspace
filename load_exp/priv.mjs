const [root] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs'), pw = H.playwright(), type = pw[H.BROWSER], fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
const site = await H.serve();
const probe = async page => page.evaluate(async () => {
    const est = await navigator.storage.estimate().catch(() => ({})), limit = performance.memory && performance.memory.jsHeapSizeLimit;
    const blob = await new Promise(done => { const q = indexedDB.open('probe-x', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onerror = () => done('open ' + q.error); q.onsuccess = () => { try { const t = q.result.transaction('s', 'readwrite'), r = t.objectStore('s').put(new Blob(['x']), 1); r.onerror = e => { e.preventDefault(); done('put ' + r.error); }; r.onsuccess = () => done('可以'); } catch (e) { done('throw ' + e.message); } }; });
    return { quotaMB: Math.round((est.quota || 0) / 1e6), heapMB: limit ? Math.round(limit / 1e6) : null, blob };
});
const opts = H.BROWSER === 'chromium' && process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {};
const b = await type.launch(opts); const c = await b.newContext(); const p = await c.newPage(); await p.goto(site.base + 'help.html'); console.log(H.BROWSER, '私密（一般的測試環境）', JSON.stringify(await probe(p))); await b.close();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prof-')); const pc = await type.launchPersistentContext(dir, opts); const pp = await pc.newPage(); await pp.goto(site.base + 'help.html'); console.log(H.BROWSER, '一般（有使用者資料夾）', JSON.stringify(await probe(pp))); await pc.close(); fs.rmSync(dir, { recursive: true, force: true });
await site.close();
