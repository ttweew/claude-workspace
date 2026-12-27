// 是不是私密瀏覽（12/28）：分頁一關，存在瀏覽器裡的錄製檔就全部不見。錄影日的手機剛好開著私密瀏覽的話，一個下午就白錄了
// 瀏覽器不會直接說，只能看跡象。Safari 私密瀏覽時不能把 Blob 放進 IndexedDB（12/26 發現的，js/data/library.js），一般的分頁可以；兩種都在 WebKit 試過
// 捷徑：Chrome 看不出來，回答「不是」。它故意不讓網站知道：能用的空間以前私密的特別小，133 版起一律說 10 GB，
//   手機空間快滿時一般的分頁也會變小，照空間猜會亂嚇人。所以「錄影那天怎麼排」也寫了一句不要用私密瀏覽
const NAME = 'private-check';

export function isPrivate() {
    return new Promise(done => {
        const open = indexedDB.open(NAME, 1);
        open.onupgradeneeded = () => open.result.createObjectStore('try');
        open.onerror = () => done(false);
        open.onsuccess = () => {
            const db = open.result, end = answer => { db.close(); indexedDB.deleteDatabase(NAME); done(answer); };
            const put = db.transaction('try', 'readwrite').objectStore('try').put(new Blob(['x']), 1);
            put.onsuccess = () => end(false);
            // 空間滿了也會失敗，那不是私密瀏覽：只認「Blob 存不進去」
            put.onerror = e => { e.preventDefault(); end(/blob/i.test(put.error && put.error.message)); };
        };
    }).catch(() => false);      // 這個瀏覽器完全不能存：錄的時候自己會說（js/ui/library-panel.js）
}
