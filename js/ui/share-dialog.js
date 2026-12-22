// 分享這次的成績（第二輪打磨 5，12/22）：先看到要傳出去的那張圖，再選怎麼傳
//   手機：「傳送圖片」用系統的分享選單（LINE、IG、訊息…）；電腦：「複製圖片」，到 LINE 貼上就好；兩種都可以存成檔案、或只傳文字（11/14 的那段）
//   用瀏覽器內建的 <dialog>：後面按不到、鍵盤焦點不會跑出去、Esc 收起來，都不用自己寫；手機的「上一頁」見 js/ui/back.js
//   圖在這台裝置上畫（share-card.js），按了才送出去
import { drawCard, cardFigure, cardBlob } from './share-card.js';
import { cardFileName } from '../analysis/share-card.js';
import { shareOrCopy } from './share.js';
import { downloadBlob } from '../data/recorder.js';
import { isPhone } from '../platform/support.js';

// 這個瀏覽器怎麼把圖送出去：'send'（系統分享選單）、'copy'（複製圖片）、null（只能存檔）
// 電腦也有系統分享選單的（Windows 的 Chrome），複製再貼到 LINE 比較快，所以手機才先用分享選單
export function sendMethod(file, { nav = navigator, phone = isPhone(), Item = globalThis.ClipboardItem } = {}) {
    let share = false;
    try { share = typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] }); } catch (err) { /* 不能傳檔案 */ }
    const copy = !!nav.clipboard && typeof nav.clipboard.write === 'function' && typeof Item === 'function';
    return phone && share ? 'send' : copy ? 'copy' : share ? 'send' : null;
}

// els：{ dialog, image, send, sendText（按鈕上的字）, save, words（傳文字）, note, close }；back：js/ui/back.js
export function setupShareDialog({ dialog, image, send, sendText, save, words, note, close }, { back }) {
    let file = null, method = null, link = '', message = '', release = null, turn = 0;

    async function open({ plan, items, text, url }) {
        const mine = ++turn;
        message = text;
        file = null;
        note.textContent = '';
        words.lastElementChild.textContent = isPhone() ? '只傳文字' : '複製文字';
        for (const old of dialog.querySelectorAll('.copy-fallback')) old.remove();
        image.alt = plan.title + ' ' + plan.big.value + (plan.big.unit ? ' ' + plan.big.unit : '') + '的成績圖卡：' + plan.foot.map(t => t.label + ' ' + t.value).join('、');
        image.removeAttribute('src');
        send.disabled = save.disabled = true;
        send.hidden = false;
        dialog.showModal();
        release = back ? back.push(() => dialog.close()) : null;
        try {
            const blob = await cardBlob(drawCard(document.createElement('canvas'), plan, cardFigure(plan, items), url));
            if (mine !== turn || !dialog.open) return;
            file = new File([blob], cardFileName(plan), { type: 'image/png' });
            link = URL.createObjectURL(blob);
            image.src = link;
            method = sendMethod(file);
            sendText.textContent = method === 'copy' ? '複製圖片' : '傳送圖片';
            send.dataset.how = method || '';   // 圖示跟著換（css/score.css）
            send.hidden = !method;
            send.disabled = save.disabled = false;
        } catch (err) {
            console.warn('成績圖卡畫不出來：', err);
            send.hidden = true;
            note.textContent = '這個瀏覽器畫不出圖片，可以改傳文字';
        }
    }

    send.addEventListener('click', async () => {
        if (!file) return;
        try {
            if (method === 'copy') await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
            else await navigator.share({ files: [file] });
            note.textContent = method === 'copy' ? '已複製圖片，到 LINE 或訊息裡貼上就好' : '已經送到分享選單';
        } catch (err) {
            // 自己關掉分享選單：不用說什麼；其他情況告訴他還有別的辦法
            note.textContent = err && err.name === 'AbortError' ? '' : '這個瀏覽器不能直接' + (method === 'copy' ? '複製' : '傳送') + '圖片，請改按「存圖片」';
        }
    });
    save.addEventListener('click', () => {
        if (!file) return;
        downloadBlob(file.name, file);
        note.textContent = '已存成「' + file.name + '」';
    });
    words.addEventListener('click', () => shareOrCopy(message, words, note));
    close.addEventListener('click', () => dialog.close());
    // 按旁邊暗下來的地方也收起來（<dialog> 自己就是整個方框，按到框外面時 target 也是它，所以看座標）
    dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const r = dialog.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    });
    // Esc、上一頁、按叉叉都會到這裡：把瀏覽紀錄多放的那一格退掉；圖不留著（1080×1350 一張約 200 KB）
    dialog.addEventListener('close', () => {
        turn++;
        if (release) release();
        release = null;
        file = null;
        if (link) URL.revokeObjectURL(link);
        link = '';
    });
    return { open, supported: typeof dialog.showModal === 'function' };
}
