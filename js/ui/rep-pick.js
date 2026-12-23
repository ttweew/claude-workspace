// 成績單的「每一下蹲多深」（第二輪打磨 1，12/22）：一下一條，點哪一條就看那一下的姿勢，和標準動作疊在一起比
//   以前只看得到最差的那一下；現在每一下都看得到，做錯的部位是紅線（和鏡頭畫面標紅的同一段）
// 每一條是單選按鈕（看不到圓圈）：鍵盤按左右鍵換、螢幕閱讀器念「第 7 下，膝蓋 84 度，大腿再低 15 度就平行，腳跟離地」；手指在上面滑也會跟著換
// 骨架是每一下最低點的那一格（main.js 的 attachPose），只在這台裝置的畫面上，不存、不上傳
import { errorRule } from '../analysis/form.js';
import { DEPTH_LINES, depthHeight, goodHeight, kneesHeight, barKind, KNEE_BAR } from '../analysis/rep-series.js';
import { toGo } from '../analysis/reps.js';
import { hasKnees, KNEES_OK_TEXT } from '../analysis/front-count.js';
import { userFigure, standardFigure, wrongLines, COMPARED } from './pose-compare.js';
import { userFront, standardFront } from './front-figure.js';
import { setLine } from './nowrap.js';

const NS = 'http://www.w3.org/2000/svg';
const DEPTH = { good: { squat: '蹲到位', other: '到位' }, close: { squat: '再低一點', other: '再低一點' }, shallow: { squat: '太淺', other: '太淺' } };
const FLOOR = 160;               // 示範動畫的地板在 162：腳最低的那一點不畫到地板下面
const TITLE = { squat: '每一下蹲多深', pushup: '每一下撐多低', lunge: '每一下蹲多深' };
// 面對手機做的深蹲（12/24）：長條是膝蓋打開多少，虛線以下是往內夾
const KNEES = { title: '每一下的膝蓋', line: '以下是\n內夾' };

const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
};
const svgEl = (parent, tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent.append(e);
    return e;
};
const line = points => 'M' + points.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

// 那一下的說明（純文字，測試直接看）：{ title, note }
export function repText(workoutId, rep, score) {
    const line = DEPTH_LINES[workoutId], value = line.of(rep);
    const errors = (rep.errors || []).map(id => errorRule(workoutId, id)).filter(Boolean);
    if (hasKnees(rep)) {
        const wide = rep.knees >= 100 ? '兩膝比兩腳寬 ' + (rep.knees - 100) + '%' : '兩膝的距離是兩腳的 ' + rep.knees + '%';
        return { title: '第 ' + rep.n + ' 下，' + (errors.length ? errors.map(r => r.short).join('、') : KNEES_OK_TEXT),
            note: wide + (errors.length ? '。' + errors.map(r => r.text + '。').join('') : '，朝腳尖打開。') };
    }
    if (rep.front) return { title: '第 ' + rep.n + ' 下，只數次數', note: '這一下看不清楚姿勢。側身、手腳都拍到，才看得到有沒有到位、有沒有做錯。' };
    const angle = Math.round(rep.min);
    const depth = DEPTH[rep.depth][workoutId === 'squat' ? 'squat' : 'other'];
    // 深蹲看的是大腿：講清楚是哪裡再低幾度、低到哪裡
    const parts = [rep.depth === 'good' ? depth + '了' : value === null ? depth : line.thigh ? '大腿再低 ' + toGo(value, line) + '° 就平行' : '再低 ' + toGo(value, line) + '° 就到位'];
    if (!errors.length && rep.depth === 'good') parts.push(typeof rep.similarity === 'number' ? '和標準動作相似 ' + Math.round(rep.similarity) + '%' : '沒有偵測到錯誤');
    return {
        title: '第 ' + rep.n + ' 下，' + line.joint + ' ' + angle + '°' + (score === null || score === undefined ? '' : '，' + score + ' 分'),
        note: parts.join('，') + '。' + errors.map(r => r.text + '。').join('')
    };
}

// box：放的地方；items：每一下（計次的動作，main.js 的 tracker.items）；scores：每一下的 AI 評分（沒有的是 null）；start：先選哪一下（0 起）
// onPick(i)：使用者自己換到第幾下（重播分析：上面的曲線圖跟著跳到那一下）
// 棒式、只數次數的不畫，回傳 false；全部面對手機、看了膝蓋的（12/24）長條改畫膝蓋打開多少，先選膝蓋最窄的那一下
export function renderRepPick(box, { workout, items, scores = [], start = 0, onPick = null }) {
    box.replaceChildren();
    const kind = COMPARED.includes(workout) ? barKind(items) : null, knees = kind === 'knees';
    box.hidden = !kind;
    if (!kind) return false;
    if (knees) start = items.reduce((best, r, i) => (hasKnees(r) && !(hasKnees(items[best]) && items[best].knees <= r.knees) ? i : best), 0);

    const n = items.length;
    const field = el('fieldset', 'rp-field');
    field.append(el('legend', 'rp-title', knees ? KNEES.title : TITLE[workout]), el('p', 'rp-hint', '點一條，看那一下的姿勢'));
    const plot = el('div', 'rp-plot');
    // 到位的那條線：長條碰到線就是到位（不只靠顏色）
    const mark = el('div', 'rp-line');
    mark.style.setProperty('--at', knees ? kneesHeight({ front: true, knees: KNEE_BAR.line }) : goodHeight(workout));
    mark.append(el('span', '', knees ? KNEES.line : DEPTH_LINES[workout].thigh ? '平行' : DEPTH_LINES[workout].good + '°\n到位'));
    const bars = el('div', 'rp-bars');
    bars.style.setProperty('--n', n);
    // 編號：擠不下就隔幾下寫一個，選到的那一下一定寫
    const every = [1, 2, 5, 10, 20, 50, 100].find(k => n / k <= 14) || 100;
    // 第一下和最後一下一定寫；中間的照間隔，離頭尾太近的不寫（28 下時「1」旁邊不再擠一個「2」）
    const ticked = i => i === 0 || i === n - 1 || ((i + 1) % every === 0 && i >= every * 0.75 && n - 1 - i >= every * 0.75);
    const nums = [];
    const inputs = items.map((r, i) => {
        const wrong = (r.errors || []).length > 0;
        const label = el('label', 'rp-bar ' + (!r.front ? r.depth : wrong ? 'close' : 'front') + (wrong ? ' wrong' : ''));
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'repPick';
        input.value = String(i);
        const t = repText(workout, { ...r, n: r.n || i + 1 }, scores[i]);
        input.setAttribute('aria-label', t.title + '，' + t.note);
        const col = el('span', 'rp-col');
        col.style.setProperty('--h', (knees ? kneesHeight(r) : depthHeight(workout, r)).toFixed(3));
        const num = el('span', 'rp-n' + (ticked(i) ? '' : ' skip'), String(r.n || i + 1));
        nums.push(num);
        label.append(input, col, num);
        bars.append(label);
        return input;
    });
    plot.append(mark, bars);
    field.append(plot);

    const art = document.createElementNS(NS, 'svg');
    art.setAttribute('class', 'rp-art');
    art.setAttribute('viewBox', '6 14 228 156');
    art.setAttribute('role', 'img');
    const key = el('p', 'rp-key');
    const you = el('span', 'you'), std = el('span', 'std');
    you.append(el('i'), '你');
    std.append(el('i'), '標準動作');
    key.append(you, std);
    const title = el('p', 'rp-now'), note = el('p', 'rp-note');
    const words = el('div', 'rp-words');
    words.append(title, note);
    box.append(field, art, key, words);

    function draw(pose, cls) {
        const g = svgEl(art, 'g', { class: cls });
        svgEl(g, 'path', { d: pose.lines.map(line).join('') });
        if (pose.head) svgEl(g, 'circle', { cx: pose.head[0].toFixed(1), cy: pose.head[1].toFixed(1), r: 9 });
        return g;
    }
    let shown = -1;      // 現在畫的是哪一下
    function pick(i) {
        shown = i;
        const r = { ...items[i], n: items[i].n || i + 1 }, t = repText(workout, r, scores[i]);
        // 面對手機的那一下從正面畫（front-figure.js），側面的照舊
        const p = r.pose, facing = r.front === true;
        const figure = !p ? null : facing ? (workout === 'squat' ? userFront(p.landmarks, p.width, p.height) : null) : userFigure(workout, p.landmarks, p.width, p.height, p.facing);
        const standard = !facing ? standardFigure(workout) : workout === 'squat' ? standardFront(figure ? figure.ankles : undefined) : null;
        inputs[i].checked = true;
        // 選到的編號是一個白底圓圈：旁邊擠不下的數字先收起來，不會疊在一起
        const band = (bars.clientWidth || 300) / n;
        nums.forEach((num, k) => num.classList.toggle('near', k !== i && Math.abs(k - i) * band < 24));
        art.replaceChildren();
        svgEl(art, 'path', { class: 'rp-floor', d: 'M14 162H226' });
        if (standard) draw(standard, 'rp-std');
        if (figure) {
            const you = draw(figure, 'rp-you');
            // 骨架用腳踝對齊標準動作；腳跟離地時腳踝比較高，腳尖會畫到地板下面：整個人往上移到腳尖踩在地上（和真的一樣：踮起來人會變高）
            const feet = facing ? [] : [figure.at.ankle, figure.at.toe, figure.at.frontAnkle, figure.at.frontToe].filter(Boolean).map(p => p[1]);
            const lift = workout === 'pushup' || !feet.length ? 0 : Math.max(0, Math.max(...feet) - FLOOR);
            const up = 'translate(0 ' + (-lift).toFixed(1) + ')';
            you.setAttribute('transform', up);
            const rules = (r.errors || []).map(id => errorRule(workout, id)).filter(Boolean);
            const wrong = facing ? (rules.length ? figure.legs : []) : rules.flatMap(x => wrongLines(figure, x.parts));
            if (wrong.length) svgEl(art, 'path', { class: 'rp-wrong', d: wrong.map(line).join(''), transform: up });
        }
        you.hidden = !figure;
        art.setAttribute('aria-label', figure ? '第 ' + r.n + ' 下最低點的姿勢，和標準動作疊在一起' : '標準動作最低點的姿勢（這一下沒有記到骨架）');
        setLine(title, t.title);
        setLine(note, t.note);
    }
    const choose = i => {
        pick(i);
        if (onPick) onPick(i);
    };
    bars.addEventListener('change', event => choose(Number(event.target.value)));
    // 一開始就先選好分數最差的那一下，曲線圖還在開頭：再點它一次也要跳過去（已經選到的不會有 change；
    // 點別下時 click 比 change 早，這時 shown 還是上一下，所以不會做兩次）
    bars.addEventListener('click', event => {
        const i = inputs.indexOf(event.target);
        if (i >= 0 && i === shown && onPick) onPick(i);
    });
    // 手指（滑鼠）按著在長條上滑：滑到哪一條就換到哪一下，不用一條一條點
    const at = event => {
        const r = bars.getBoundingClientRect();
        return Math.max(0, Math.min(n - 1, Math.floor((event.clientX - r.left) / r.width * n)));
    };
    let dragging = false;
    bars.addEventListener('pointerdown', event => { dragging = event.isPrimary; });
    bars.addEventListener('pointermove', event => {
        if (!dragging || !event.isPrimary || (event.pointerType === 'mouse' && !event.buttons)) return;
        const i = at(event);
        if (!inputs[i].checked) choose(i);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) bars.addEventListener(type, () => { dragging = false; });
    pick(Math.max(0, Math.min(n - 1, start)));
    return true;
}
