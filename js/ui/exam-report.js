// 實測報表的三張卡片（12/24，report.html）：「提示有沒有用」的結論、圖、每個人的表；「手機怎麼擺」和論文並排的表；「做到累」看不看得出來（12/27）
// 怎麼算在 js/data/trial-report.js、place-report.js、tired-report.js；這裡只管畫面。文字都用 textContent（檔案是外部來的）
import { missedText, trialSummary, trialVerdict, LUNA } from '../data/trial-report.js';
import { placeTables, placeCell, placeLine } from '../data/place-report.js';
import { tiredSummary, tiredText } from '../data/tired-report.js';
import { metres, PLACE_CM } from '../data/exams.js';
import { percentText } from '../data/metrics.js';
import { WORKOUTS } from '../analysis/workouts.js';

const SVG = 'http://www.w3.org/2000/svg';
const $ = id => document.getElementById(id);
function html(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
}
function svgEl(tag, attrs, parent, text) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
}
const cell = (tag, text, scope) => { const c = html(tag, '', text); if (scope) c.scope = scope; return c; };
function table(cls, head, rows) {
    const t = html('table', 'stats ' + cls);
    const tr = html('tr');
    tr.append(...head.map(h => cell('th', h, 'col')));
    const thead = html('thead'), tbody = html('tbody');
    thead.append(tr);
    tbody.append(...rows);
    t.append(thead, tbody);
    return t;
}
function scroller(label, inner) {
    const wrap = html('div', 'table-wrap');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', label);
    wrap.append(inner);
    return wrap;
}
const whole = x => (x === null ? '—' : Math.round(x * 100) + '%');

// ---------- 提示有沒有用 ----------
// 左右兩張一樣的圖（有提示的人、沒提示的人），同一個縱軸 0～100%：粗線是平均，細線是每個人。中間那一欄塗淡色的是有提示的那一組
const W = 300, H = 190, PAD = { left: 38, right: 18, top: 24, bottom: 40 };
const X = [0, 1, 2].map(i => PAD.left + 26 + i * (W - PAD.left - PAD.right - 52) / 2);
const Y = v => PAD.top + (1 - v) * (H - PAD.top - PAD.bottom);
const path = shares => shares.map((v, i) => (v === null ? null : X[i].toFixed(1) + ',' + Y(v).toFixed(1))).filter(Boolean).map((p, i) => (i ? 'L' : 'M') + p).join('');
const GROUP = coach => (coach ? '第 2 組有提示' : '第 2 組也不提示（對照）');

function panel(g) {
    const fig = html('figure', 'trial-fig');
    fig.append(html('figcaption', '', GROUP(g.coach) + '：' + g.people.length + ' 人'));
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': GROUP(g.coach) + '，做對的比例平均：第 1 組 ' + whole(g.shares[0]) + '、第 2 組 ' + whole(g.shares[1]) + '、第 3 組 ' + whole(g.shares[2]) }, fig);
    if (g.coach) svgEl('rect', { class: 'trial-band', x: X[1] - 30, y: PAD.top - 12, width: 60, height: H - PAD.top - PAD.bottom + 12, rx: 6 }, svg);
    for (const v of [0, 0.5, 1]) {
        svgEl('line', { class: v ? 'trial-grid' : 'trial-axis', x1: PAD.left, x2: W - PAD.right, y1: Y(v), y2: Y(v) }, svg);
        svgEl('text', { class: 'trial-tick', x: PAD.left - 6, y: Y(v) + 4, 'text-anchor': 'end' }, svg, v * 100 + '%');
    }
    X.forEach((x, i) => {
        svgEl('text', { class: 'trial-name', x, y: H - 22, 'text-anchor': 'middle' }, svg, '第 ' + (i + 1) + ' 組');
        svgEl('text', { class: 'trial-tick', x, y: H - 6, 'text-anchor': 'middle' }, svg, i === 1 && g.coach ? '有提示' : '不提示');
    });
    for (const p of g.people) {
        const shares = p.sets.map(s => (s ? s.share : null));
        const one = svgEl('g', { class: 'trial-one' }, svg);
        svgEl('title', {}, one, '受測者 ' + p.subject + '：' + shares.map(whole).join(' → '));
        svgEl('path', { d: path(shares) }, one);
        shares.forEach((v, i) => { if (v !== null) svgEl('circle', { cx: X[i], cy: Y(v), r: 2.5 }, one); });
    }
    svgEl('path', { class: 'trial-mean', d: path(g.shares) }, svg);
    g.shares.forEach((v, i) => {
        if (v === null) return;
        svgEl('circle', { class: 'trial-dot', cx: X[i], cy: Y(v), r: 5 }, svg);
        svgEl('text', { class: 'trial-value', x: X[i], y: Y(v) < PAD.top + 14 ? Y(v) + 20 : Y(v) - 10, 'text-anchor': 'middle' }, svg, whole(v));
    });
    return fig;
}

const signed = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.round(Math.abs(x) * 100) + '%';

export function showTrial(rows) {
    const s = trialSummary(rows);
    $('trialCard').hidden = !s.people.length;
    if (!s.people.length) return;
    const verdict = trialVerdict(s, percentText);
    $('trialVerdict').textContent = verdict.head;
    $('trialWhy').textContent = verdict.why;
    const groups = s.groups.filter(g => g.people.length);
    $('trialCharts').replaceChildren(...groups.map(panel));
    $('trialCharts').hidden = $('trialLegend').hidden = !groups.length;

    const [coached, control] = s.groups, facts = [];
    const who = key => [[coached, '有提示的 '], [control, '沒提示的 ']].filter(([g]) => g.people.length).map(([g, name]) => name + g[key] + '／' + g.people.length + ' 人').join('、');
    if (s.used.length) {
        facts.push('第 3 組比第 1 組做對得多：' + who('better'));
        facts.push('第 3 組做對的比做錯的多：' + who('most') + '。那篇研究也這樣算：用 App 練的有 ' + percentText(LUNA.app) + '、物理治療師帶的有 ' + percentText(LUNA.therapist) + '（專家看影片算的）');
    }
    if (control.people.length) facts.push('沒提示的人，第 1 組和第 3 組平均就差 ' + whole(control.again) + '：同一個人做兩次本來就會不一樣，進步要比這個大才算數');
    const scored = groups.filter(g => g.scores[0] !== null && g.scores[2] !== null);
    if (scored.length) facts.push('AI 評分（只評數到的那幾下），第 1 組 → 第 3 組：' + scored.map(g => (g.coach ? '有提示的 ' : '沒提示的 ') + Math.round(g.scores[0]) + ' → ' + Math.round(g.scores[2]) + ' 分').join('、'));
    if (missedText(s)) facts.push('網站沒數到的當作沒做對（蹲得太淺，或沒站直就再蹲）：' + missedText(s));
    for (const p of s.left) facts.push('受測者 ' + p.subject + ' 沒有算進來：' + p.why);
    $('trialFacts').replaceChildren(...facts.map(t => html('li', '', t)));

    $('trialTable').replaceChildren(scroller('每個人三組做對的比例', table('trial-table', ['受測者', '分組', '第 1 組', '第 2 組', '第 3 組', '多了'], s.people.map(p => {
        const tr = html('tr');
        const share = x => (x ? (x.share === null ? '看不清楚' : x.right + '／' + x.total) : '沒錄');
        tr.append(cell('th', p.subject, 'row'), cell('td', p.coach === null ? '—' : p.coach ? '有提示' : '對照'), ...p.sets.map(x => cell('td', share(x))), cell('td', p.change === null ? '—' : signed(p.change)));
        return tr;
    }))));
}

// ---------- 做到累 ----------
export function showTired(rows) {
    const t = tiredText(tiredSummary(rows));
    $('tiredCard').hidden = !t;
    if (!t) return;
    $('tiredVerdict').textContent = t.head;
    $('tiredLines').replaceChildren(...t.lines.map(x => html('li', '', x)));
}

// ---------- 手機怎麼擺 ----------
export function showPlace(rows) {
    const tables = placeTables(rows);
    $('placeCard').hidden = !tables.length;
    $('placeTables').replaceChildren(...tables.flatMap(t => {
        const name = WORKOUTS[t.workout].name;
        const body = t.lines.map(l => {
            const tr = html('tr');
            tr.append(cell('th', l.name, 'row'), ...l.cells.map(c => {
                const td = html('td', c.sets ? (c.ok === c.sets ? 'ok' : 'warn') : '', placeCell(c));
                td.append(html('small', '', '論文 ' + percentText(c.paperOk / 100)));
                return td;
            }));
            return tr;
        });
        return [html('h3', 'metrics-title', name + '（受測者 ' + t.people.join('、') + '）'), html('p', 'place-line', placeLine(t, percentText)),
            scroller(name + '：12 種擺法數到幾下', table('place-table', ['方向', ...PLACE_CM.map(cm => metres(cm) + ' 公尺')], body))];
    }));
}
