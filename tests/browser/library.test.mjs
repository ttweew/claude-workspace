// 錄製檔存進手機（IndexedDB，js/data/library.js；12/26，瀏覽器端到端）
//   Safari 的私密瀏覽（Playwright 的 WebKit 就是）不能把 Blob 放進 IndexedDB：以前整筆存不了，實測時每錄一組就跳一次下載。改存內容（ArrayBuffer）
//   以前存的 Blob 還在別人的手機裡：照樣列得出來、讀得到、刪得掉
import test from 'node:test';
import assert from 'node:assert/strict';
import { BROWSER, launch, serve, open } from './harness.mjs';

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
