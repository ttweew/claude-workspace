// 成績單「怎麼練」那一列（12/24，js/analysis/drills.js）：會動的示範、要準備什麼、三個步驟、做多少、太難和太簡單怎麼換
//   首頁的成績單和重播分析共用；「下次先改這一件事」旁邊的「怎麼練」按了就打開這一列
import { DemoFigure } from './demo.js';
import { FIGURES } from './figures.js';
import { setRow } from './score-card.js';

const el = (tag, className, text) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
};

// row：<details class="rs-row">；box：裡面放內容的 <div>；jump：「怎麼練」按鈕（在「下次先改這一件事」那一塊）
export function setupDrillRow({ row, box, jump }) {
    let shown = '', watch = null;
    jump.addEventListener('click', () => {
        row.open = true;
        row.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        row.querySelector('summary').focus({ preventScroll: true });
    });
    return {
        // drill：drills.js 的 pickDrill；null 是沒有要練的（這一列、按鈕都收起來）。同一個就不動：回答「還能再做幾下」時不會把打開的這一列收起來
        show(drill) {
            const key = drill ? drill.id + drill.lead : '';
            jump.hidden = !drill;
            if (key === shown && drill) return;
            shown = key;
            if (watch) watch.disconnect();
            watch = null;
            box.replaceChildren();
            setRow(row, drill ? (drill.easier ? '先做' : '') + drill.name : null);
            if (!drill) return;
            const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            art.setAttribute('viewBox', '0 0 240 180');
            art.setAttribute('class', 'demo-art');
            art.setAttribute('role', 'img');
            art.setAttribute('aria-label', drill.name + '的示範動畫，做法寫在下面');
            const steps = el('ol', 'drill-steps');
            steps.append(...drill.steps.map(text => el('li', '', text)));
            const swap = el('dl', 'drill-swap');
            for (const [name, text] of [['太難', drill.levels.easier], ['太簡單', drill.levels.harder]]) {
                const div = el('div');
                div.append(el('dt', '', name), el('dd', '', text));
                swap.append(div);
            }
            const words = el('div', 'drill-words');
            words.append(...(drill.need ? [el('p', 'drill-need', '要準備：' + drill.need)] : []), steps, el('p', 'drill-dose', drill.dose));
            const main = el('div', 'drill-main');
            main.append(art, words);
            box.append(el('p', 'drill-lead', drill.lead), main, swap,
                el('p', 'drill-note', [drill.tip || '', drill.ai ? drill.ai + '。' : '', '一週練 2～3 天；哪裡會痛就停。'].filter(Boolean).join(' ')));
            const figure = new DemoFigure(art, drill.id, FIGURES);
            // 看得到才動：收起來、捲出去、關掉成績單時停
            watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? figure.start() : figure.stop()));
            watch.observe(art);
        }
    };
}
