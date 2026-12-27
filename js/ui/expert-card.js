// 實測報表的「專家怎麼看」（12/24，report.html）：網站和專家一不一樣、專家彼此一不一樣、專家看的「提示有沒有用」
// 怎麼算在 js/data/expert-report.js；這裡只管畫面，文字都用 textContent（檔案是外部來的）
import { expertReport } from '../data/expert-report.js';
import { trialVerdict } from '../data/trial-report.js';
import { percentText } from '../data/metrics.js';
import { metricsTable } from './metrics-table.js';

const $ = id => document.getElementById(id);
// 那篇研究（Luna 等人 2021）：App 和三位專家的多數看法一樣的比例；三位專家兩兩之間的 kappa
export const LUNA_SAME = 0.565, LUNA_KAPPA = '0.27～0.32';
const kappaText = k => (k === null || !Number.isFinite(k) ? '—' : (Math.round(k * 100) / 100).toFixed(2));

function agreeTable(lines) {
    const wrap = document.createElement('div'), table = document.createElement('table'), thead = document.createElement('thead'), tbody = document.createElement('tbody');
    wrap.className = 'table-wrap';
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', '看法一不一樣');
    table.className = 'stats agree-table';
    const row = (tag, cells) => {
        const tr = document.createElement('tr');
        tr.append(...cells.map((text, i) => {
            const c = document.createElement(tag === 'th' || i === 0 ? 'th' : 'td');
            if (c.tagName === 'TH') c.scope = tag === 'th' ? 'col' : 'row';
            c.textContent = text;
            return c;
        }));
        return tr;
    };
    thead.append(row('th', ['誰和誰', '比了', '看法一樣', '一致程度']));
    tbody.append(...lines.map(l => row('td', [l.name, l.n + ' 下', percentText(l.same), kappaText(l.kappa)])));
    table.append(thead, tbody);
    wrap.append(table);
    return wrap;
}

export function showExperts(ratings, rows) {
    const r = expertReport(ratings, rows);
    $('expertCard').hidden = !r;
    if (!r) return;
    const who = r.raters.length > 1 ? ' ' + r.raters.length + ' 位專家' : '專家 ' + r.raters[0] + ' ';
    $('expertVerdict').textContent = r.site.n ? '網站和' + who + '看法一樣的有 ' + percentText(r.site.same) : '評分檔和實測檔對不起來';
    const pairs = r.between.filter(b => b.n).map(b => b.same);
    $('expertWhy').textContent = !r.site.n ? '要把「提示有沒有用」的實測檔和評分檔一起選，影片的檔名是代號加第幾組（例如 A1、A3）'
        : r.site.n + ' 下裡 ' + Math.round(r.site.same * r.site.n) + ' 下'
            + (pairs.length ? '。專家彼此一樣的是 ' + (pairs.length > 1 ? percentText(Math.min(...pairs)) + '～' + percentText(Math.max(...pairs)) : percentText(pairs[0])) : '')
            + '。那篇研究裡，App 和專家一樣的是 ' + percentText(LUNA_SAME);
    const lines = [...(r.site.n ? [{ name: '網站和專家' + (r.raters.length > 1 ? '（過半數）' : ''), ...r.site }] : []), ...r.between.filter(b => b.n).map(b => ({ name: b.a + ' 和 ' + b.b, ...b }))];
    $('expertTables').replaceChildren(...(lines.length ? [agreeTable(lines)] : []),
        ...(r.site.n ? [metricsTable('四個指標：網站說的和專家說的比', '和專家比', [{ label: '網站', ...r.site }])] : []));
    const facts = [];
    if (r.trial.used.length) {
        const v = trialVerdict(r.trial, percentText);
        facts.push('照專家看的，「提示有沒有用」：' + v.head + '。' + v.why);
    }
    // 對不起來的不在上面的比例裡，要寫出來（12/27）：以前直接不見，看起來比較準
    if (r.missed) facts.push('專家看到、網站沒數到的有 ' + r.missed + ' 下（多半是蹲得太淺），不在上面的比例裡');
    if (r.extra) facts.push('網站數到、專家沒按的有 ' + r.extra + ' 下，也不在上面的比例裡');
    if (r.raters.length < 2) facts.push('只有一位專家：最好請兩位以上，才知道專家彼此看法一不一樣（那篇研究的三位專家，一致程度只有 ' + LUNA_KAPPA + '）');
    facts.push(...r.missing.map(m => m + '，沒有算進來'));
    $('expertFacts').replaceChildren(...facts.map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
}
