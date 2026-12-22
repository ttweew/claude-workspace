// 鏡頭畫面工具列的「更多」（第二輪打磨 2，12/22）：窄的畫面把編號、數據、全螢幕、選鏡頭收起來
//   手機直拿時以前一行擠六顆按鈕，每顆只有 40 高、字縮到剩兩個；運動時其實只用得到結束、錄影、音量
//   寬的畫面（600 像素以上）照舊一顆一顆排，「更多」不出現（css/style.css）；這裡只管打開、收起來
//   打開：焦點移到第一個；選了、點旁邊、按 Esc 就收起來（按 Esc 焦點回到「更多」）

export function setupToolMenu(button, menu, bar) {
    const items = () => [...menu.children].filter(el => !el.hidden);
    const isOpen = () => button.getAttribute('aria-expanded') === 'true';
    function set(on) {
        if (isOpen() === on) return;
        button.setAttribute('aria-expanded', String(on));
        bar.classList.toggle('menu-open', on);
    }
    button.addEventListener('click', () => {
        set(!isOpen());
        if (isOpen() && items()[0]) items()[0].focus();
    });
    // 按了裡面的按鈕就收起來；選單（選鏡頭）換了才收
    menu.addEventListener('click', event => { if (event.target.closest('button')) set(false); });
    menu.addEventListener('change', () => set(false));
    document.addEventListener('pointerdown', event => {
        if (isOpen() && !menu.contains(event.target) && !button.contains(event.target)) set(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !isOpen()) return;
        event.preventDefault();
        set(false);
        button.focus();
    });
    return { close: () => set(false) };
}
