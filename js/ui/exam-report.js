// 實測報表的三張卡片（12/24，report.html）：「提示有沒有用」的結論、圖、每個人的表；「手機怎麼擺」和論文並排的表；「做到累」看不看得出來（12/27）
// 怎麼算在 js/data/trial-report.js、place-report.js、tired-report.js；這裡只管畫面。文字都用 textContent（檔案是外部來的）
import { degrees, missedText, shareText, trialSummary, trialVerdict, turnedText, LUNA, TRIAL } from '../data/trial-report.js';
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
// ---------- 提示有沒有用 ----------
// 左右兩張一樣的圖（有提示的人、沒提示的人），同一個縱軸：大腿平均還差幾度才和地面平行，最上面是平行，線往上走就是蹲得更低了
//   粗線是平均，細線是每個人。中間那一欄塗淡色的是有提示的那一組
const W = 300, H = 190, PAD = { left: 38, right: 18, top: 24, bottom: 40 };
const X = [0, 1, 2].map(i => PAD.left + 26 + i * (W - PAD.left - PAD.right - 52) / 2);
const GROUP = coach => (coach ? '第 2 組有提示' : '第 2 組也不提示（對照）');
const shortText = v => (v === null ? '算不出來' : degrees(v) === '0°' ? '平行' : '差 ' + degrees(v));
// 縱軸最下面是幾度：兩張圖一樣，整十的度數，至少 20（大家都差一點點的時候，不要把 1° 畫得很大）
const deepest = people => Math.max(20, Math.ceil(Math.max(0, ...people.flatMap(p => p.sets.map(x => (x && x.short) || 0))) / 10) * 10);

function panel(g, most) {
    const Y = v => PAD.top + v / most * (H - PAD.top - PAD.bottom);
    const path = list => list.map((v, i) => (v === null ? null : X[i].toFixed(1) + ',' + Y(v).toFixed(1))).filter(Boolean).map((p, i) => (i ? 'L' : 'M') + p).join('');
    const fig = html('figure', 'trial-fig');
    fig.append(html('figcaption', '', GROUP(g.coach) + '：' + g.people.length + ' 人'));
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': GROUP(g.coach) + '，大腿平均還差幾度才和地面平行：' + g.shorts.map((v, i) => '第 ' + (i + 1) + ' 組' + shortText(v)).join('、') }, fig);
    if (g.coach) svgEl('rect', { class: 'trial-band', x: X[1] - 30, y: PAD.top - 12, width: 60, height: H - PAD.top - PAD.bottom + 12, rx: 6 }, svg);
    for (const v of [0, most / 2, most]) {
        svgEl('line', { class: v === most ? 'trial-axis' : 'trial-grid', x1: PAD.left, x2: W - PAD.right, y1: Y(v), y2: Y(v) }, svg);
        svgEl('text', { class: 'trial-tick', x: PAD.left - 6, y: Y(v) + 4, 'text-anchor': 'end' }, svg, v ? v + '°' : '平行');
    }
    X.forEach((x, i) => {
        svgEl('text', { class: 'trial-name', x, y: H - 22, 'text-anchor': 'middle' }, svg, '第 ' + (i + 1) + ' 組');
        svgEl('text', { class: 'trial-tick', x, y: H - 6, 'text-anchor': 'middle' }, svg, i === 1 && g.coach ? '有提示' : '不提示');
    });
    for (const p of g.people) {
        const list = p.sets.map(x => (x ? x.short : null));
        if (list.every(v => v === null)) continue;
        const one = svgEl('g', { class: 'trial-one' }, svg);
        svgEl('title', {}, one, '受測者 ' + p.subject + '：' + list.map(shortText).join(' → '));
        svgEl('path', { d: path(list) }, one);
        list.forEach((v, i) => { if (v !== null) svgEl('circle', { cx: X[i], cy: Y(v), r: 2.5 }, one); });
    }
    svgEl('path', { class: 'trial-mean', d: path(g.shorts) }, svg);
    g.shorts.forEach((v, i) => {
        if (v === null) return;
        svgEl('circle', { class: 'trial-dot', cx: X[i], cy: Y(v), r: 5 }, svg);
        svgEl('text', { class: 'trial-value', x: X[i], y: Y(v) < PAD.top + 14 ? Y(v) + 20 : Y(v) - 10, 'text-anchor': 'middle' }, svg, degrees(v));
    });
    return fig;
}

const signed = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.round(Math.abs(x) * 100) + '%';
const moved = x => (x === null ? '—' : degrees(x) === '0°' ? '一樣' : (x > 0 ? '低 ' : '高 ') + degrees(Math.abs(x)));

export function showTrial(rows) {
    const s = trialSummary(rows);
    $('trialCard').hidden = !s.people.length;
    if (!s.people.length) return;
    const verdict = trialVerdict(s, percentText);
    $('trialVerdict').textContent = verdict.head;
    $('trialWhy').textContent = verdict.why;
    const groups = s.groups.filter(g => g.people.length), most = deepest(s.used);
    $('trialCharts').replaceChildren(...groups.map(g => panel(g, most)));
    $('trialCharts').hidden = $('trialLegend').hidden = !groups.length;

    const [coached, control] = s.groups, facts = [];
    const who = (key, of) => [[coached, '有提示的 '], [control, '沒提示的 ']].filter(([g]) => of(g)).map(([g, name]) => name + g[key] + '／' + of(g) + ' 人').join('、');
    if (s.used.some(p => p.lower !== null)) facts.push('第 3 組的大腿比第 1 組低 ' + TRIAL.clear + '° 以上：' + who('deeper', g => g.measured) + '。公開影片裡的 21 個人沒有提示連做三組，20 個人前後差不到 ' + TRIAL.clear + '°');
    if (control.drift !== null) facts.push('沒提示的人，第 1 組和第 3 組平均就差 ' + degrees(control.drift) + '：同一個人做兩次本來就會不一樣，進步要比這個大才算數');
    if (shareText(s, percentText)) facts.push(shareText(s, percentText));
    if (s.used.length) facts.push('第 3 組做對的比做錯的多：' + who('most', g => g.people.length) + '。那篇研究也這樣算：用 App 練的有 ' + percentText(LUNA.app) + '、物理治療師帶的有 ' + percentText(LUNA.therapist) + '（專家看影片算的）');
    const scored = groups.filter(g => g.scores[0] !== null && g.scores[2] !== null);
    if (scored.length) facts.push('AI 評分（只評數到的那幾下），第 1 組 → 第 3 組：' + scored.map(g => (g.coach ? '有提示的 ' : '沒提示的 ') + Math.round(g.scores[0]) + ' → ' + Math.round(g.scores[2]) + ' 分').join('、'));
    if (missedText(s)) facts.push('網站沒數到的當作沒做對（蹲得太淺，或沒站直就再蹲）：' + missedText(s));
    if (turnedText(s)) facts.push(turnedText(s));
    for (const p of s.used.filter(x => x.lower === null)) facts.push('受測者 ' + p.subject + ' 只算進做對的比例：看得到大腿的不到 ' + TRIAL.least + ' 下，算不出差幾度');
    for (const p of s.left) facts.push('受測者 ' + p.subject + ' 沒有算進來：' + p.why);
    $('trialFacts').replaceChildren(...facts.map(t => html('li', '', t)));

    // 大字是大腿平均還差幾度（主要的尺），小字是做對幾下。有沒有提示寫在代號下面、不另外一欄：手機上最後一欄（變化）才看得到，不用左右滑
    const both = (big, small, tag = 'td') => { const c = cell(tag, big, tag === 'th' ? 'row' : ''); if (small) c.append(html('small', '', small)); return c; };
    $('trialTable').replaceChildren(html('p', 'note', '每個人：大字是大腿平均還差幾度，小字是做對幾下'), scroller('每個人三組差幾度、做對幾下', table('trial-table', ['受測者', '第 1 組', '第 2 組', '第 3 組', '變化'], s.people.map(p => {
        const tr = html('tr');
        const one = x => (!x ? both('沒錄') : x.share === null ? both('看不清楚') : both(shortText(x.short), x.right + '／' + x.total));
        tr.append(both(p.subject, p.coach === null ? '' : p.coach ? '有提示' : '對照', 'th'), ...p.sets.map(one), both(moved(p.lower), p.change === null ? '' : signed(p.change)));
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
