// 2 分鐘動作體檢的畫面（12/24，js/analysis/checkup.js）：首頁「智慧課表」卡片裡的那一列、做完的結果
//   先量再排課表：量到的弱點，課表開始那一項時會提醒（plan.js 的 focus）
import { CHECK, LEVELS, canPlan, firstFix, homeLine, loadChecks, missing, rowNews, verdict } from '../analysis/checkup.js';

// 顏色和成績單的圓環一樣：綠 做得好、黃 差一點、紅 做錯了或差很多
const COLOR = { good: 'good', watch: 'close', work: 'wrong', none: 'none' };
const el = (tag, className, text) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
};

// 首頁那一列。els：{ title, text, start, see }；onStart()、onSee()
export function setupCheckRow(els, { onStart, onSee }) {
    let blocked = false;
    function render() {
        const line = homeLine(loadChecks());
        els.title.textContent = line.title;
        els.text.textContent = line.text;
        els.start.textContent = line.button;
        els.start.disabled = blocked;
        els.see.hidden = !line.see;
    }
    els.start.addEventListener('click', () => { if (!blocked) onStart(); });
    els.see.addEventListener('click', () => onSee());
    render();
    return {
        refresh: render,
        setDisabled(on) {
            blocked = on;
            render();
        }
    };
}

// 結果。els：{ when, rows, fix, fixTitle, fixWhy, more（怎麼練那一塊）, again }；drillRow：js/ui/drill-card.js 的 setupDrillRow
//   check：這次的 { date, rows }；before：上一次的（沒有是 null）
export function setupCheckResult(els, { drillRow }) {
    return {
        show(check, before) {
            const d = new Date(check.date), full = !missing(check.rows), fix = firstFix(check.rows);
            els.when.textContent = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0')
                + (before ? '，和 ' + (new Date(before.date).getMonth() + 1) + '/' + new Date(before.date).getDate() + ' 比' : '');
            els.rows.replaceChildren(...CHECK.map(c => {
                const v = verdict(c.id, check.rows[c.id]), n = before ? rowNews(c.id, check.rows[c.id], before.rows[c.id]) : null;
                const li = el('li', 'ck-row ' + COLOR[v.level]), head = el('p', 'ck-head');
                head.append(el('span', 'ck-name', c.name), el('span', 'ck-tag', LEVELS[v.level]));
                li.append(head, el('p', 'ck-value', v.value), ...(v.note ? [el('p', 'ck-note', v.note)] : []), ...(n ? [el('p', 'ck-news ' + n.trend, n.text)] : []));
                return li;
            }));
            els.fix.hidden = !fix && !full;     // 有的沒量到：不說都做得好
            els.fixTitle.textContent = fix ? (fix.drill || fix).name : '四項都做得好';
            els.fixWhy.textContent = fix ? fix.name + '：' + fix.value + '。' + (fix.drill ? fix.drill.why : fix.note) : '照平常練就好，兩週後再測一次。';
            drillRow.show(fix ? fix.drill : null);
            els.more.hidden = !fix || !fix.drill;
            els.again.textContent = canPlan(check.rows) ? '開始課表' : '再測一次';
        }
    };
}
