// 按下去的反應（第二輪打磨 0，12/22）：iPhone、iPad 的 Safari 要有人在聽 touchstart，按鈕才會套用「按下去」的樣子（css/style.css 的 :active）
// 這裡什麼都不做，只是讓瀏覽器知道有人在聽；passive：告訴瀏覽器不會擋捲動，捲起來不會卡
// 每一頁都載入（包括沒有其他程式的研究成果頁）
document.addEventListener('touchstart', () => {}, { passive: true });
