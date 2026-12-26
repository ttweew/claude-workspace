// 瀏覽器自己的錯誤訊息換成看得懂的話（12/26：用 Safari 核心測試時，雙人對戰把「Load failed」直接寫在畫面上）
// 只管最常見的一種：檔案下載不了。每一家的說法不一樣：
//   Chrome「Failed to fetch」、Safari「Load failed」、Firefox「NetworkError when attempting to fetch resource.」
//   經過離線功能（sw.js）時，前面還會多「FetchEvent.respondWith received an error」；載入程式檔失敗的又是另一種寫法
// 其他的照原樣給（多半是我們自己寫的中文，或回報問題時用得到的細節）
const NO_NETWORK = /failed to fetch|load failed|networkerror|network connection was lost|importing a module script failed|error loading dynamically imported module/i;

export function plainError(err) {
    const text = String((err && err.message) || err || '不知道的錯誤');
    return NO_NETWORK.test(text) ? '檔案下載不了，請檢查網路' : text;
}
