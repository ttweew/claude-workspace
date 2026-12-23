// 四個指標的表（11/25；12/24 從 report.js 搬出來，「專家怎麼看」也用）
import { percentText } from '../data/metrics.js';

// 一張表：第一欄是名字（動作，或 AI 模型／規則），接著四個指標、再來四格；手機上比畫面寬，框可以用鍵盤捲動（和「每一組」一樣）
// 四個指標放前面：320 寬的手機一打開就看得到（11/25 截圖：四格放前面時，四個指標全部在畫面外，要往右捲才看得到）
// region 的名字（label）每一張都不一樣：螢幕閱讀器才分得出來（axe-core 的 landmark-unique）
const METRIC_HEAD = ['精確率', '召回率', '準確率', 'F1', '抓到', '漏掉', '誤報', '沒事'];
export function metricsTable(label, first, lines) {
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', label);
    const table = document.createElement('table');
    table.className = 'stats metrics-table';
    const cell = (tag, text, scope) => { const c = document.createElement(tag); c.textContent = text; if (scope) c.scope = scope; return c; };
    const head = document.createElement('tr');
    head.append(cell('th', first, 'col'), ...METRIC_HEAD.map(h => cell('th', h, 'col')));
    const thead = document.createElement('thead');
    thead.append(head);
    const tbody = document.createElement('tbody');
    for (const l of lines) {
        const tr = document.createElement('tr');
        if (l.workout === 'total') tr.className = 'total';
        const c = l.counts;
        tr.append(cell('th', l.label, 'row'), ...[l.precision, l.recall, l.accuracy, l.f1].map(x => cell('td', percentText(x))),
            ...[c.tp, c.fn, c.fp, c.tn].map(n => cell('td', String(n))));
        tbody.append(tr);
    }
    table.append(thead, tbody);
    wrap.append(table);
    return wrap;
}
