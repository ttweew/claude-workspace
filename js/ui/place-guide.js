// 教人擺手機、站好的畫面（第二輪打磨 4，12/22）：影像上的人形框、下面一句大字和幾步檢查；規則在 js/analysis/placing.js
//   人形框照示範動畫的起始姿勢畫（深蹲、弓箭步側身站，伏地挺身、棒式側面趴著），不用另外畫圖，示範改了框也跟著改
//   站著的框照影像的高度放：人在框裡大約佔八成高，剛好是 2～3 公尺遠
//   這時候大字儀表板、上方的大字、動作錯誤先藏起來（css/style.css 的 #stage.placing）：一次只看一件事
import { POSES } from './demo.js';
import { P } from '../skeleton/landmarks.js';

const NS = 'http://www.w3.org/2000/svg';
const NAMES = { upright: '手機立直', body: '全身入鏡', side: '側身' };
// 框外面留多少（viewBox 比人大一點）
const VIEW = { standing: '32 -20 160 206', lying: '16 50 208 132' };

// 起始姿勢的身體：哪幾條線、多粗（上身粗、腿細一點、脖子最細）。站著的不畫手：手畫出來是一個圈，看不出是人
const BODY = {
    squat: ({ lines: [body], head }) => [[body.slice(0, 2), 25], [body.slice(1), 18], [[body[0], head], 11]],
    lunge: ({ lines: [body, back], head }) => [[body.slice(0, 2), 25], [body.slice(1), 18], [back, 18], [[body[0], head], 11]],
    pushup: ({ lines: [body, arm], head }) => [[body.slice(-2), 25], [body.slice(0, -1), 18], [arm, 13], [[body[body.length - 1], head], 11]]
};
BODY.plank = BODY.pushup;
const HEAD = 11.5;
// 人在鏡頭原始畫面裡朝右 1、朝左 -1、看不出來 0：框跟著人的方向轉，不用人配合框。趴著看頭在哪邊（這時候腳尖朝下，看不出面向）
export function bodyFacing(pose, lying) {
    if (!pose) return 0;
    if (!lying) return pose.view.view === 'front' ? 0 : pose.view.facing;
    const mid = (a, b) => (pose.landmarks[P[a]].x + pose.landmarks[P[b]].x) / 2;
    const dx = mid('LEFT_SHOULDER', 'RIGHT_SHOULDER') - mid('LEFT_HIP', 'RIGHT_HIP');
    return Math.abs(dx) < 0.05 ? 0 : Math.sign(dx);
}

const make = (tag, attrs, kids = []) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    e.append(...kids);
    return e;
};

// 照逗號拆開，逗號留在前一段：「手機往下斜了，立直一點」→「手機往下斜了，」「立直一點」
export const splitSay = text => text.match(/[^，]*，|[^，]+$/g) || [];

// root：整塊；裡面有 .pg-shape（svg）、.pg-say、.pg-steps（ol）、.pg-ask（iPhone：按了才能量手機的角度）；stage：鏡頭畫面
export function setupPlaceGuide(root, stage, { onAsk }) {
    const [shape, say, list, ask, panel] = ['.pg-shape', '.pg-say', '.pg-steps', '.pg-ask', '.pg-panel'].map(q => root.querySelector(q));
    let on = false, drawn = '', placed = '';
    const items = new Map(Object.entries(NAMES).map(([id, name]) => {
        const li = document.createElement('li'), mark = document.createElement('span'), text = document.createElement('span');
        mark.className = 'pg-mark';
        // 勾是畫好疊在數字上面的，做到時換成勾；螢幕閱讀器唸「好了」
        mark.append(document.createElement('b'), make('svg', { viewBox: '0 0 24 24', role: 'img', 'aria-label': '好了' }, [make('path', { d: 'M5 12.5l4.5 4.5L19 7.5', pathLength: 1 })]));
        text.textContent = name;
        li.append(mark, text);
        li.hidden = true;
        list.append(li);
        return [id, li];
    }));
    ask.addEventListener('click', () => onAsk());

    function draw(id, lying) {
        if (drawn === id) return;
        drawn = id;
        const pose = POSES[id](0), parts = BODY[id](pose), viewBox = lying ? VIEW.lying : VIEW.standing;
        const [x, y, width, height] = viewBox.split(' '), area = { x, y, width, height };
        shape.setAttribute('viewBox', viewBox);
        // 輪廓：同一個身體畫粗、細兩次（往外、往內各多 grow），粗的減掉細的，剩下外面一圈
        const figure = (color, grow) => [
            ...parts.map(([line, w]) => make('path', { d: 'M' + line.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L'), fill: 'none', stroke: color, 'stroke-width': w + 2 * grow, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
            make('circle', { cx: pose.head[0].toFixed(1), cy: pose.head[1].toFixed(1), r: HEAD + grow, fill: color })
        ];
        // 兩圈：深色的寬一點墊在下面，亮的背景（白牆、窗戶）也看得清楚；和骨架的粉筆線同一個做法
        const ring = (name, outer, inner) => [
            make('mask', { id: name, maskUnits: 'userSpaceOnUse', ...area }, [...figure('#fff', outer), ...figure('#000', inner)]),
            make('rect', { class: name, ...area, mask: 'url(#' + name + ')' })
        ];
        shape.replaceChildren(...ring('pg-edge', 2.9, -0.9), ...ring('pg-line', 2.1, 0));
    }

    // 框放在影像裡。橫拿時下面那塊在左邊：站著的框在正中間碰不到，趴著的框很寬，放在它右邊剩下的地方（人離中間差一成沒關係）
    function place(at, lying) {
        const key = [at.left, at.top, at.width, at.height, lying].map(Number).join();
        if (placed === key) return;
        placed = key;
        const p = panel.getBoundingClientRect(), beside = lying && p.top < at.top + at.height && p.right < at.left + at.width / 2;
        const left = beside ? Math.max(at.left, p.right + 8) : at.left;
        Object.assign(shape.style, { left: Math.round(left) + 'px', top: Math.round(at.top) + 'px', width: Math.round(at.left + at.width - left) + 'px', height: Math.round(at.height) + 'px' });
    }

    // r：Placing.update 的結果；at：影像在螢幕上的位置（main.js 的 viewRect）；flip：框要不要左右翻（null 是看不出來，維持原樣）
    // canAsk：iPhone 還沒問過能不能量手機的角度；covered：下面被別的東西蓋住（數據面板打開），先收起來
    function show(r, { id, lying = false, at, flip = null, canAsk = false, covered = false }) {
        const now = !covered && (r.state === 'show' || r.state === 'cheer');
        if (now !== on) {
            on = now;
            root.hidden = !on;
            stage.classList.toggle('placing', on);
        }
        if (!on) return;
        draw(id, lying);
        const good = r.state === 'cheer';
        if (root.classList.contains('good') !== good) root.classList.toggle('good', good);
        if (flip !== null && shape.classList.contains('flip') !== flip) shape.classList.toggle('flip', flip);
        place(at, lying);
        // 一行放不下時在逗號換行，不會從詞的中間斷開（中文瀏覽器哪個字都可以斷）
        //   不用「往回看」的正規表示式：iOS 16.4 以前看不懂，整個首頁會載不起來（12/22～12/24 就是這樣，tests/old-iphone.test.mjs 會擋）
        if (say.textContent !== r.say) say.replaceChildren(...splitSay(r.say).map(part => {
            const span = document.createElement('span');
            span.textContent = part;
            return span;
        }));
        const first = canAsk ? 2 : 1;   // 問能不能量手機的角度那一格是第 1 步
        for (const [key, li] of items) {
            const i = r.checks.findIndex(c => c.id === key);
            if (li.hidden !== i < 0) li.hidden = i < 0;
            if (i < 0) continue;
            if (li.dataset.state !== r.checks[i].state) li.dataset.state = r.checks[i].state;
            const n = li.firstChild.firstChild, no = String(first + i);
            if (n.textContent !== no) n.textContent = no;
        }
        if (ask.hidden === canAsk) ask.hidden = !canAsk;
    }
    return { show, hide: () => show({ state: 'done' }, {}) };
}
