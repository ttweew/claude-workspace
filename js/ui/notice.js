// 出狀況時的說明（第二輪打磨 6，12/22）：發生什麼事、怎麼辦（一步一步）、一顆可以按的按鈕
//   以前只在「開始」下面多一行小字，常常沒看到；也沒說下一步按哪裡
// 用瀏覽器內建的 <dialog>；很舊的瀏覽器沒有，照舊只寫那一行小字（show 回傳 false）
export function setupNotice(dialog, { back }) {
    const [title, text, steps, main, close] = ['Title', 'Text', 'Steps', 'Main', 'Close'].map(k => document.getElementById(dialog.id + k));
    let release = null, run = null;

    // info：{ title, text, steps: [字串] }；action：主要按鈕 { label, run }（run 在按下去的那一下裡面跑，開鏡頭要這樣瀏覽器才給開）；沒有就只有「知道了」
    function show(info, action = null) {
        if (typeof dialog.showModal !== 'function') return false;
        title.textContent = info.title;
        text.textContent = info.text || '';
        text.hidden = !info.text;
        steps.hidden = !(info.steps && info.steps.length);
        steps.replaceChildren(...(info.steps || []).map(s => {
            const li = document.createElement('li'), span = document.createElement('span');
            span.textContent = s;
            li.append(span);
            return li;
        }));
        run = action ? action.run : null;
        main.hidden = !action;
        main.textContent = action ? action.label : '';
        if (!dialog.open) {
            dialog.showModal();
            release = back ? back.push(() => dialog.close()) : null;
        }
        return true;
    }
    main.addEventListener('click', () => {
        const go = run;
        dialog.close();
        if (go) go();
    });
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
        if (release) release();
        release = null;
        run = null;
    });
    return { show, close: () => { if (dialog.open) dialog.close(); } };
}
