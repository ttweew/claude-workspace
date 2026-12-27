// 網頁有一個檔案沒下載到時（12/27）：自己重新整理一次；還是不行就說出來，給一顆「再試一次」
// 為什麼：首頁有 160 個檔案，少一個程式檔，瀏覽器就一個程式都不跑：畫面看起來和平常一樣，按什麼都沒反應，也沒有說明；
//   少的是樣式檔，整頁只剩黑色的大圖示。12/27 晚上正式網站的檢查遇到一次（GitHub 有一瞬間忙線，回 503）；
//   手機從 Wi-Fi 換到行動網路的那一刻，正在下載的也會全部斷掉
// 只能整頁重來：同一次打開，瀏覽器記得「這個檔案下載失敗」，不會再去拿
// 不是模組，放在 <head> 的樣式和其他程式之前：後面的檔案出事它才知道；模組自己少一個檔案就不會跑
// 說明的樣式直接寫在這裡：沒下載到的可能就是樣式檔
(function () {
    var KEY = 'loadRetried', trouble = false;

    // 這一頁自己的程式、樣式。別的網站的（Google 的驗證程式）不管：少了它網站照常能用
    function ours(el) {
        var url = el && (el.tagName === 'SCRIPT' ? el.src : el.tagName === 'LINK' && el.rel === 'stylesheet' ? el.href : '');
        return !!url && url.indexOf(location.origin + '/') === 0;
    }

    function failed(e) {
        if (trouble || !ours(e.target)) return;
        trouble = true;
        try {
            // 記下「自己重新整理過了」，整頁都載好才擦掉：一直下載不到時不會重新整理個沒完
            if (!sessionStorage.getItem(KEY)) {
                sessionStorage.setItem(KEY, '1');
                location.reload();
                return;
            }
        } catch (err) { /* 記不了（瀏覽器不讓網站存東西）：不自己重新整理，直接說 */ }
        if (document.body) tell();
        else document.addEventListener('DOMContentLoaded', tell);
    }

    function tell() {
        var box = document.createElement('div'), text = document.createElement('p'), button = document.createElement('button');
        box.id = 'loadTrouble';
        box.setAttribute('role', 'alert');
        box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:96px;z-index:9999;max-width:420px;margin:0 auto;padding:16px;box-sizing:border-box;'
            + 'border-radius:16px;background:#F2C14E;color:#131416;font:16px/1.5 system-ui,-apple-system,"Noto Sans TC",sans-serif;box-shadow:0 8px 32px rgba(0,0,0,.4)';
        text.style.cssText = 'margin:0 0 12px';
        text.textContent = '網頁少了一個檔案，按了可能沒有反應。多半是網路斷了一下，再試一次就好。';
        button.type = 'button';
        button.textContent = '再試一次';
        button.style.cssText = 'display:block;width:100%;min-height:48px;padding:0 16px;border:0;border-radius:12px;background:#131416;color:#EDEBE6;font:600 16px/1.5 system-ui,-apple-system,"Noto Sans TC",sans-serif;cursor:pointer';
        button.addEventListener('click', function () { location.reload(); });
        box.append(text, button);
        document.body.append(box);
    }

    window.addEventListener('error', failed, true);     // 檔案沒下載到的事件不會往上傳，要用 true 才聽得到
    window.addEventListener('load', function () {
        window.removeEventListener('error', failed, true);
        if (trouble) return;
        try { sessionStorage.removeItem(KEY); } catch (err) { /* 本來就沒記 */ }
    });
})();
