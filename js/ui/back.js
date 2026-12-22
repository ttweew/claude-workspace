// 手機的「上一頁」（Android 的返回鍵、iPhone 從左邊滑）：先收起最上面那一層，不是直接離開網站（第二輪打磨，12/22）
//   以前運動到一半按到「上一頁」，整個網站就關掉了，那一組沒有總結也看不到成績單
// 做法：每打開一層（設定、選 AI、鏡頭、成績單）就在瀏覽紀錄多放一格（網址不變），按「上一頁」退掉那一格時收起最上面那一層；
//   按網站自己的按鈕收起來時，多的那幾格也退掉，不會留著讓人多按好幾次
// 一個換一個的時候（選 AI → 鏡頭、鏡頭 → 成績單）：等這一輪的事情都做完才看差幾格，一格換一格就什麼都不用動
//
// history、listen、later：瀏覽器的 history、聽 popstate、等一下再做（測試換成假的）
export function createBackStack({ history, listen, later }) {
    const open = [];          // 打開著的層，最上面的在最後：{ back() }
    let entries = history.state && history.state.layer ? 1 : 0;   // 瀏覽紀錄裡我們多放了幾格（開著一層時重新整理：那一格還在）
    let leaving = 0;          // 我們自己退回去的，等著收到的 popstate 幾次（不是使用者按的）
    let waiting = false;

    function sync() {
        waiting = false;
        while (entries < open.length) {
            entries++;
            history.pushState({ layer: entries }, '');
        }
        if (entries > open.length) {
            const extra = entries - open.length;
            entries = open.length;
            leaving++;
            history.go(-extra);
        }
    }
    function plan() {
        if (waiting) return;
        waiting = true;
        later(sync);
    }
    listen(() => {
        if (leaving) {
            leaving--;
            return;
        }
        if (entries) entries--;
        const top = open[open.length - 1];
        if (top) top.back();
        plan();
    });
    if (entries) plan();

    return {
        // 打開一層；回傳收起來時要叫的函式（怎麼收起來的都要叫，叫幾次都一樣）
        push(back) {
            const layer = { back };
            open.push(layer);
            plan();
            return () => {
                const i = open.indexOf(layer);
                if (i < 0) return;
                open.splice(i, 1);
                plan();
            };
        }
    };
}

let shared = null;
export function backStack() {
    if (!shared) {
        shared = createBackStack({
            history: window.history,
            listen: fn => window.addEventListener('popstate', fn),
            later: fn => setTimeout(fn, 0)
        });
    }
    return shared;
}
