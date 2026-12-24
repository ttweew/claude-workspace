// 首頁「今天要做什麼運動？」（10/19 組員回饋：很多人沒看到下面的動作卡片，直接按「開啟鏡頭」，
// 進了只看骨架的自由模式：不計次、沒有運動總結、也不會上傳雲端）
// 四個大按鈕：按了選好這個動作，轉場到「用哪一個 AI 看你做深蹲？」的畫面（js/ui/model-screen.js，main.js 的 onPick 打開）
//   11/24 使用者：選了要做的動作之後，要有一個介面讓使用者選 MediaPipe 還是 YOLO（老師 11/18 要使用者自己選模型）；
//   同一天下午：不要像設定一樣放在首頁，要轉場到一個畫面選。所以按鈕本身不開鏡頭，開鏡頭是轉場畫面裡的「開始深蹲」
// #startBtn 一直是「用目前選的動作、目前選的模型開鏡頭」（智慧課表、測試、完整回歸都按它），只是放的位置和字跟著目前選的動作換：
//   選的是某個動作（剛做完回到首頁、或網址 ?workout=）：四個大按鈕下面一行「開始深蹲 · MediaPipe lite」，
//   不用再選一次，直接用上次選的 AI 開始（要換 AI：再按一次「深蹲」）
//   自由模式：最下面那一行小字「只看骨架」（按了直接開，模型用進階設定選的；首次打開沒選過動作時也是這樣，
//   大按鈕要先選動作，第一眼就不會只看到一個「開始」而進了不計次的自由模式）
// 選的是某個動作時，最下面另外一行小字（#freeBtn）可以改用自由模式（按了直接開，和以前一樣）
// 「AI 全自動」打開時（12/23）：不用選動作，AI 認出來就自己開始數、換動作也跟著換。四個大按鈕下面一律是「直接開始 · AI 認動作」，
// 不管上次做的是哪一個（以前剛做完深蹲時寫「開始深蹲」，要到最下面找一行寫著「不計次」的小字）；最下面那一行收起來
import { WORKOUTS, getWorkout, setWorkout, onWorkoutChange, formatSeconds } from '../analysis/workouts.js';
import { savedStrict } from '../analysis/strict.js';

export const PICKS = ['squat', 'pushup', 'plank', 'lunge'];
// 按鈕上第二行小字：還沒做過的寫網站算什麼（和示範動畫的說法一樣），做過的寫上次幾下（lastText）
// 手機 320 寬時按鈕裡大約放得下 7 個字：太長會擠成兩行
export const SUB = { squat: '計次 · 看大腿', pushup: '計次 · 看手肘', plank: '計時 · 一直線', lunge: '計次 · 看膝蓋' };
export const FREE_TEXT = '只看骨架（自由模式，不計次）';
export const AUTO_TEXT = '直接開始 · AI 認動作';

// 目前選的動作 → #startBtn 放哪裡、寫什麼（認不得的代號當作自由模式）
// model：會用哪一個 AI（js/ui/model-pick.js 的 choiceLabel，例如「MediaPipe lite」）；空的就只寫「開始深蹲」
// auto：「AI 全自動」開著（上次選的動作還是記著，大按鈕上照樣打勾）
export function startLook(id, model, auto = false) {
    if (auto) return { place: PICKS.includes(id) ? id : 'auto', text: AUTO_TEXT };
    if (!PICKS.includes(id)) return { place: 'free', text: FREE_TEXT };
    const name = '開始' + WORKOUTS[id].name;
    return { place: id, text: typeof model === 'string' && model ? name + ' · ' + model : name };
}

// 這個動作上一次的結果 → 「上次 10 下」「上次撐 0:26」；history：這台裝置的紀錄，新的在最後面（js/analysis/session.js 的 loadHistory）；沒做過是 ''
export function lastText(history, id) {
    const s = [...(Array.isArray(history) ? history : [])].reverse().find(x => x && x.workout === id);
    if (!s) return '';
    if (WORKOUTS[id].kind === 'hold') return Number.isFinite(s.best) ? '上次撐 ' + formatSeconds(s.best) : '';
    const test = savedStrict(s);      // 上次是測驗：寫合格幾下（12/24）
    if (test) return '測驗 ' + test.valid + ' 下';
    return Number.isFinite(s.count) && s.count > 0 ? '上次 ' + s.count + ' 下' : '';
}

// grid：四個大按鈕（index.html 裡就有，12/22 起不用程式放進來，載入時下面的東西才不會往下跳）；quick：四個大按鈕下面那一行（「開始深蹲 · MediaPipe lite」）；freeLine：最下面那一行小字的框
// modelText()：現在選的 AI 的名字；auto()：「AI 全自動」有沒有開著；history()：這台裝置的運動紀錄（按鈕上寫「上次 10 下」）；onPick(button)：按了某個動作（main.js 從這顆按鈕轉場到選 AI 的畫面）
// 回傳 { setDisabled(on), refresh() }：setDisabled 是這個瀏覽器不能開鏡頭時，全部的按鈕一起變灰；refresh 是換了 AI、開關「AI 全自動」時重寫按鈕上的字
export function setupStartPick({ grid, quick, freeLine, startBtn, freeBtn, modelText, auto, history, onPick }) {
    const buttons = new Map();
    for (const id of PICKS) {
        const button = grid.querySelector('[data-workout="' + id + '"]');
        // 只選動作、打開選 AI 的畫面；開鏡頭是那個畫面裡的「開始」（它按 #startBtn：開鏡頭前的準備都在 #startBtn 那裡，喚醒聲音、語音）
        button.addEventListener('click', () => {
            setWorkout(id);
            if (onPick) onPick(button);
        });
        buttons.set(id, button);
    }
    freeBtn.addEventListener('click', () => {
        setWorkout('free');
        startBtn.click();
    });

    function render() {
        const autoOn = !!(auto && auto()), look = startLook(getWorkout().id, modelText ? modelText() : '', autoOn);
        // 上次選的那個：白框、右上角打勾（css/style.css 的 .current::after，只給看的；螢幕閱讀器念 aria-current 的「目前的項目」）
        for (const [id, button] of buttons) {
            const on = id === look.place;
            button.classList.toggle('current', on);
            if (on) button.setAttribute('aria-current', 'true');
            else button.removeAttribute('aria-current');
            const sub = button.querySelector('.wb-sub'), text = lastText(history ? history() : [], id) || SUB[id];
            if (sub.textContent !== text) sub.textContent = text;
        }
        if (startBtn.textContent !== look.text) startBtn.textContent = look.text;
        if (look.place === 'free') {
            startBtn.className = 'free-start';
            if (startBtn.parentNode !== freeLine) freeLine.prepend(startBtn);
        } else {
            startBtn.className = 'quick-start';
            if (startBtn.parentNode !== quick) quick.append(startBtn);
        }
        quick.hidden = look.place === 'free';
        // 主程式接手了：不用再留位置（js/ui/first-paint.js；以前改用自由模式後，四個大按鈕下面會留一塊空白）
        document.documentElement.classList.remove('has-pick');
        freeBtn.hidden = look.place === 'free' || autoOn;
    }
    onWorkoutChange(render);
    render();

    return {
        setDisabled(on) {
            startBtn.disabled = on;
            freeBtn.disabled = on;
            for (const button of buttons.values()) button.disabled = on;
        },
        refresh: render
    };
}
