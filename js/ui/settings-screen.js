// 設定（第二輪打磨 3，12/22）：以前八張卡片夾在首頁中間，手機首頁有五個半畫面長；收成蓋在首頁上面的一層
//   手機：整個畫面，從下面浮上來；電腦：右邊一塊，旁邊看得到首頁，點旁邊就收起來
//   打開：導覽列的「設定」、網址 ./#settings（別的頁面的導覽列）。改了馬上有效、馬上記住，「完成」只是收起來
//   Esc、手機的「上一頁」（js/ui/back.js）也收起來，焦點回到打開它的那顆按鈕
// 這裡只管打開和收起來；每一項設定自己的程式沒有變（goal-pick.js、voice-pick.js、cloud-panel.js…，id 都一樣）
//
// els：{ root（整層）, title（打開時焦點放的地方）, done（「完成」）, opener（導覽列的「設定」）}
// setInert(on)：後面的首頁不能按；back：js/ui/back.js；onClose()：收起來之後
export const SETTINGS_HASH = '#settings';

export function setupSettingsScreen({ root, title, done, opener, setInert, back, onClose }) {
    let release = null;   // 收起來時把瀏覽紀錄多放的那一格退掉
    let from = null;      // 從哪裡打開的（收起來焦點回去）

    function open(button = opener) {
        if (!root.hidden) return;
        from = button;
        root.hidden = false;
        setInert(true);
        release = back ? back.push(() => close()) : null;
        title.focus({ preventScroll: true });
    }
    function close() {
        if (root.hidden) return;
        root.hidden = true;
        setInert(false);
        if (release) release();
        release = null;
        if (from && from.isConnected) from.focus({ preventScroll: true });
        if (onClose) onClose();
    }

    opener.addEventListener('click', event => {
        event.preventDefault();   // 連結本來是 ./#settings：在首頁直接打開，網址不多一段
        open();
    });
    done.addEventListener('click', close);
    // 電腦版：點旁邊暗下來的地方也收起來（只認按下去、放開都在外面的，免得在輸入框裡拖著選字放到外面就關掉）
    let pressed = false;
    root.addEventListener('pointerdown', event => { pressed = event.target === root; });
    root.addEventListener('click', event => {
        if (pressed && event.target === root) close();
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || root.hidden || event.defaultPrevented) return;
        event.preventDefault();
        close();
    });
    // 別的頁面按「設定」過來的：打開，網址的 #settings 拿掉（重新整理不會又打開）
    if (location.hash === SETTINGS_HASH) {
        history.replaceState(history.state, '', location.pathname + location.search);
        open();
    }
    return { open, close, isOpen: () => !root.hidden };
}
