// 錄製檔存進手機（IndexedDB，js/data/library.js；12/26，瀏覽器端到端）
//   Safari 的私密瀏覽（Playwright 的 WebKit 就是）不能把 Blob 放進 IndexedDB：以前整筆存不了，實測時每錄一組就跳一次下載。改存內容（ArrayBuffer）
//   以前存的 Blob 還在別人的手機裡：照樣列得出來、讀得到、刪得掉
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BROWSER, launch, serve, open } from './harness.mjs';
import { examSet } from '../exam-sets.mjs';
import { readZip } from '../../js/data/unzip.js';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

const JSON_TEXT = '{"meta":{"workout":"squat"},"frames":[]}';

test('存一段、讀回來、刪掉：內容一樣；存的是內容不是 Blob', async () => {
    const { context, page } = await open(browser, []);
    await page.goto(site.base + 'help.html');
    const out = await page.evaluate(async text => {
        const lib = await import('/js/data/library.js');
        const id = await lib.saveRecording({ name: 'a', meta: { workout: 'squat' }, seconds: 3, frames: 90, blob: new Blob([text], { type: 'application/json' }) });
        const list = await lib.listRecordings(), file = await lib.getRecordingFile(id);
        const db = await new Promise((ok, no) => { const q = indexedDB.open('recordings'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
        const kind = await new Promise(ok => { const q = db.transaction('files').objectStore('files').get(id); q.onsuccess = () => ok(Object.prototype.toString.call(q.result)); });
        db.close();
        const read = { type: file.type, text: await file.text() };
        await lib.deleteRecordings([id]);
        return { names: list.map(x => x.name), size: list[0].size, kind, read, left: (await lib.listRecordings()).length };
    }, JSON_TEXT);
    assert.deepEqual(out, { names: ['a'], size: JSON_TEXT.length, kind: '[object ArrayBuffer]', read: { type: 'application/json', text: JSON_TEXT }, left: 0 });
    assert.deepEqual(page.errors, []);
    await context.close();
});

// Safari 核心在這裡是私密瀏覽，本來就放不進 Blob，做不出以前的樣子
if (BROWSER !== 'webkit') test('12/26 以前存的（Blob）：照樣讀得到', async () => {
    const { context, page } = await open(browser, []);
    await page.goto(site.base + 'help.html');
    const out = await page.evaluate(async text => {
        const lib = await import('/js/data/library.js');
        const id = await lib.saveRecording({ name: 'old', meta: { workout: 'squat' }, seconds: 3, frames: 90, blob: new Blob(['x']) });
        const db = await new Promise((ok, no) => { const q = indexedDB.open('recordings'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(new Blob([text], { type: 'application/json' }), id);
        await new Promise(ok => { tx.oncomplete = ok; });
        db.close();
        const file = await lib.getRecordingFile(id);
        return { type: file.type, text: await file.text() };
    }, JSON_TEXT);
    assert.deepEqual(out, { type: 'application/json', text: JSON_TEXT });
    await context.close();
});

// 錄影日最後一步（12/28）：幾十段、三百多 MB 一次匯出、一次算報表。以前先全部讀進記憶體，70 段在 Safari 核心多用 733 MB，手機可能直接把網頁關掉
//   現在一段一段來（多用 186 MB）。看的是順序：前一段用完了才讀下一段
test('很多段一起匯出、一起算報表：一段一段讀，不會全部放進記憶體', async () => {
    const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
    await context.addInitScript(() => {
        const log = window.__log = [], get = IDBObjectStore.prototype.get;
        IDBObjectStore.prototype.get = function (...a) { if (this.name === 'files') log.push('讀'); return get.apply(this, a); };
        const Real = window.CompressionStream;
        window.CompressionStream = function (...a) { log.push('壓'); return new Real(...a); };
        // 下載的網址多久以後收回
        const later = window.setTimeout, keep = window.__keep = [];
        window.setTimeout = (f, ms, ...a) => { if (String(f).includes('revokeObjectURL')) keep.push(ms); return later(f, ms, ...a); };
        const post = Worker.prototype.postMessage;
        Worker.prototype.postMessage = function (m, ...a) { if (m && m.source) log.push('算'); return post.call(this, m, ...a); };
    });
    await page.goto(site.base + 'help.html');
    const sets = ['try1', 'try2', 'try3'].map((id, i) => examSet('A', id, { reps: 2, minute: i }));
    await page.evaluate(async sets => {
        const { saveRecording } = await import('/js/data/library.js');
        for (const s of sets) {
            const meta = JSON.parse(s.text).meta;
            await saveRecording({ name: s.name.replace('.json', ''), meta, seconds: 10, frames: 300, blob: new Blob([s.text]) });
        }
    }, sets);
    await page.goto(site.base + 'index.html');
    await page.click('#libraryBox > summary');
    await page.check('#homeLibrary .lib-all');
    const [zip] = await Promise.all([page.waitForEvent('download'), page.click('#homeLibrary .lib-zip')]);
    assert.deepEqual(await page.evaluate(() => window.__log), ['讀', '壓', '讀', '壓', '讀', '壓']);
    // iPhone 會先問「要下載嗎？」：20 秒後才按，檔案的網址還要在（以前 10 秒就收回）
    assert.ok(await page.evaluate(() => window.__keep.every(ms => ms >= 60000)), '網址留多久：' + await page.evaluate(() => window.__keep));
    // 都下載過了，刪除前還是提醒一次：有沒有真的下載好，網頁不知道
    let asked = '';
    page.once('dialog', d => { asked = d.message(); return d.dismiss(); });
    await page.check('#homeLibrary .lib-all');
    await page.click('#homeLibrary .lib-delete');
    assert.equal(asked, '刪除 3 段？先看一下下載的檔案在不在，刪了就找不回來。');
    const { files, skipped } = await readZip(new Blob([readFileSync(await zip.path())]));
    assert.equal(skipped, 0);
    assert.deepEqual((await Promise.all(files.map(f => f.blob.text()))).sort(), sets.map(s => s.text).sort());
    await page.goto(site.base + 'report.html');
    await page.click('#phoneBtn');
    await page.waitForFunction(() => /^已分析 3 組/.test(document.getElementById('loadStatus').textContent), null, { timeout: 30000 });
    assert.deepEqual(await page.evaluate(() => window.__log), ['讀', '算', '讀', '算', '讀', '算']);
    assert.deepEqual(page.errors, []);
    await context.close();
});
