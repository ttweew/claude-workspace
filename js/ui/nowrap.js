// 數字和單位不拆成兩行（第二輪打磨 0，12/22）：「棒式 20 秒」以前在手機上會變成上一行「棒式 20」、下一行「秒」
// 只把「數字＋單位」包進不換行的 <span class="nb">，字本身一個都沒改：螢幕閱讀器、分享文字、測試讀到的都一樣
// splitUnits：純計算（tests/design.test.mjs）；setLine：寫進畫面
const UNIT = /\d+(?:[.:／/]\d+)*\s?(?:毫秒|公分|公尺|小時|分鐘|下|秒|分|次|格|位|段|天|組|個|%|°|MB)/g;

// text → [{ text, nb }]：nb 是 true 的那一段不能換行；全部接起來就是原本的字
export function splitUnits(text) {
    const out = [];
    let at = 0;
    for (const m of String(text).matchAll(UNIT)) {
        if (m.index > at) out.push({ text: text.slice(at, m.index), nb: false });
        out.push({ text: m[0], nb: true });
        at = m.index + m[0].length;
    }
    if (at < text.length) out.push({ text: text.slice(at), nb: false });
    return out;
}

export function noBreak(text) {
    const span = document.createElement('span');
    span.className = 'nb';
    span.textContent = text;
    return span;
}

export function setLine(el, text) {
    el.replaceChildren(...splitUnits(text).map(p => (p.nb ? noBreak(p.text) : p.text)));
}
