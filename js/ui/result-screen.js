// 成績單那一層的開關（第二輪打磨 1，12/22）：做完按「結束」，直接看到成績單，不用自己往下滑找
//   以前總結放在首頁中間：結束後畫面回到首頁最上面，成績在第一個畫面外面（12/22 量：手機 390×844 從 886 像素開始）
// 這裡只管打開、收起來、焦點、Esc；內容在 js/ui/score-card.js、js/ui/rep-pick.js
//
// els：{ root（整層）, title（打開時焦點放的地方）, buttons（按了就收起來的按鈕）, again（再做一組）, status（開鏡頭的進度、打不開的原因） }
// setInert(on)：後面的首頁和導覽列不能按；onOpen()：打開之後（量得到寬度了：畫圖、播進場動畫）；onClose(refocus)
// onAgain()：再做一組（開鏡頭；要在按的這一下裡面，瀏覽器才給開）
export function setupResultScreen({ root, title, buttons, again, status, setInert, onOpen, onClose, onAgain, backStack }) {
    let release = null;   // 手機的「上一頁」也收起這一層（js/ui/back.js）：收起來時把多放的那一格退掉
    function open() {
        if (!root.hidden) return;
        root.hidden = false;
        root.scrollTop = 0;
        status.textContent = '';
        setInert(true);
        release = backStack ? backStack.push(() => close()) : null;
        // 焦點放在標題：螢幕閱讀器先念「深蹲」，鍵盤從成績單的最上面開始；不捲動（已經在最上面）
        title.focus({ preventScroll: true });
        if (onOpen) onOpen();
    }

    // refocus：收起來後焦點要不要回首頁（開鏡頭時不用，焦點會到鏡頭畫面）
    function close({ refocus = true } = {}) {
        if (root.hidden) return;
        root.hidden = true;
        setInert(false);
        if (release) release();
        release = null;
        if (onClose) onClose(refocus);
    }

    for (const b of buttons) b.addEventListener('click', () => close());
    again.addEventListener('click', () => onAgain());
    // Esc 聽整頁：點了空白處焦點會跑到 <body>，按 Esc 也要收得起來
    document.addEventListener('keydown', event => {
        // 上面還有一個小視窗（分享）：Esc 先收那個，瀏覽器自己會收
        if (event.key === 'Escape' && !root.hidden && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
            event.preventDefault();
            close();
        }
    });
    return { open, close, isOpen: () => !root.hidden, setStatus: text => { if (status.textContent !== text) status.textContent = text; } };
}
