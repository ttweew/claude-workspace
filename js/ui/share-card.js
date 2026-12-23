// 成績圖卡（第二輪打磨 5，12/22）：把 cardPlan 的內容畫成一張 1080×1350 的圖（4:5，貼 IG、LINE 都不會被裁掉）
//   粉筆白的底、石墨黑的字：和網站的主要按鈕同一組顏色，在聊天視窗裡一眼認得出來
//   只有數字和骨架線條，沒有影像；在這台裝置上畫，不上傳
import { userFigure, standardFigure } from './pose-compare.js';
import { POSES } from './demo.js';

export const CARD = { width: 1080, height: 1350 };
const M = 80;                               // 四邊留白
const PAPER = '#EDEBE6', INK = '#151618', MUTED = '#55585E', LINE = '#B9B6AE', GREEN = '#1F8A5B';
const TONE = { g: GREEN, c: '#D79A1E', s: '#C93A3A', k: '#4F7FA8', f: '#8C9096' };
const FONT = 'system-ui, -apple-system, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';

// 圖上畫哪個姿勢：最好的那一下最低點的骨架（{ figure, label }）；沒有（棒式、正面、以前的紀錄、都沒做對）就是標準動作，不寫角度
export function cardFigure(plan, items = []) {
    const rep = plan.best >= 0 ? items[plan.best] : null, p = rep && rep.pose;
    const mine = p ? userFigure(plan.workout, p.landmarks, p.width, p.height, p.facing) : null;
    if (!mine) return { figure: standardFigure(plan.workout) || POSES[plan.workout](1), label: '', at: null };
    return { figure: mine, label: Math.round(rep.min) + '°', at: plan.workout === 'pushup' ? mine.at.elbow : plan.workout === 'lunge' ? mine.at.frontKnee : mine.at.knee };
}

// 圓角方塊：畫布內建的 roundRect 要 iOS 16，這個網站支援到 iOS 15，自己畫
function rounded(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
    c.fill();
}

// 角度標籤放在關節旁邊不蓋到骨架的地方：右、上、左、下、右上、左上依序試，都會蓋到就放右邊
function tagSpot({ x, y, w, h, gap }, lines, head, k, { x0, x1, y1 }) {
    const spots = [[x + gap, y - h / 2], [x - w / 2, y - gap - h], [x - gap - w, y - h / 2], [x - w / 2, y + gap], [x + gap, y - gap - h], [x - gap - w, y - gap - h], [x - w / 2, y - gap - 2 * h], [x - gap - w, y - gap - 2 * h]];
    const thick = 3.2 * k + 6;
    const hit = (px, py, lx, ly, r) => Math.hypot(Math.max(lx - px, 0, px - lx - w), Math.max(ly - py, 0, py - ly - h)) < r;
    const clear = ([lx, ly]) => lx >= x0 && lx + w <= x1 && ly + h <= y1 && !(head && hit(head[0], head[1], lx, ly, 11 * k + 6))
        && lines.every(line => line.slice(1).every((b, i) => {
            const a = line[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6) || 1;
            return Array.from({ length: n + 1 }, (_, j) => j / n).every(t => {
                const px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t;
                // 關節附近的線本來就會碰到標籤旁邊，只算離關節遠一點的
                return Math.hypot(px - x, py - y) < gap || !hit(px, py, lx, ly, thick);
            });
        }));
    return spots.find(clear) || spots[0];
}

export function drawCard(canvas, plan, { figure, label, at }, url) {
    canvas.width = CARD.width;
    canvas.height = CARD.height;
    const c = canvas.getContext('2d'), right = CARD.width - M;
    const text = (t, x, y, size, weight, color, align = 'left') => {
        c.font = weight + ' ' + size + 'px ' + FONT;
        c.fillStyle = color;
        c.textAlign = align;
        c.fillText(t, x, y);
        return c.measureText(t).width;
    };
    // 字太長就縮到放得下
    const fit = (t, size, weight, room) => {
        c.font = weight + ' ' + size + 'px ' + FONT;
        return Math.min(size, Math.floor(size * room / c.measureText(t).width));
    };
    c.fillStyle = PAPER;
    c.fillRect(0, 0, CARD.width, CARD.height);
    c.textBaseline = 'alphabetic';

    text(plan.title, M, 144, 80, 800, INK);
    text(plan.date, right, 140, 40, 600, MUTED, 'right');

    // 大數字：最上面那一排留 60；單位跟在右邊、同一條底線
    const { value, unit } = plan.big;
    c.textAlign = 'left';   // 量字的左右邊界要照要畫的對齊方式量
    c.font = '800 96px ' + FONT;
    const unitWidth = unit ? c.measureText(unit).width + 24 : 0;
    const size = fit(value, 540, 800, right - M - unitWidth);
    c.font = '800 ' + size + 'px ' + FONT;
    const box = c.measureText(value), base = 204 + box.actualBoundingBoxAscent;
    text(value, M + box.actualBoundingBoxLeft, base, size, 800, INK);   // 數字的左邊剛好對齊標題（字型在數字左邊會留一點空）
    if (unit) text(unit, M + box.width + 24, base, 96, 800, INK);

    // 進步了：箭頭＋一句話
    let top = base + 56;
    if (plan.note) {
        const y = base + 92;
        c.strokeStyle = GREEN;
        c.lineWidth = 7;
        c.lineCap = c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(M + 4, y - 6); c.lineTo(M + 20, y - 24); c.lineTo(M + 30, y - 14); c.lineTo(M + 48, y - 34);
        c.moveTo(M + 34, y - 35); c.lineTo(M + 49, y - 35); c.lineTo(M + 49, y - 20);
        c.stroke();
        text(plan.note, M + 68, y, fit(plan.note, 40, 700, right - M - 68), 700, GREEN);
        top = y + 40;
    }

    // 下面一排：左邊每一下一條，右邊骨架；沒有長條時骨架放中間
    const rule = 1108, floor = rule - 44, wide = !plan.bars.length;
    if (!wide) {
        const n = plan.bars.length, room = 400, w = Math.min(34, room / (n * 1.4)), step = w * 1.4, bottom = floor - 62, high = Math.min(260, bottom - top);
        plan.bars.forEach((b, i) => {
            c.fillStyle = TONE[b.mark];
            rounded(c, M + i * step, bottom - high * b.height, w, high * b.height, Math.min(6, w / 3));
        });
        text(plan.caption, M, floor, 34, 600, MUTED);
    }
    const area = wide ? { x: M, w: right - M } : { x: 540, w: right - 540 };
    const pts = [...figure.lines.flat(), ...(figure.head ? [[figure.head[0] - 9, figure.head[1] - 9], [figure.head[0] + 9, figure.head[1] + 9]] : [])];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), pad = 5;
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
    const k = Math.min(area.w / (x1 - x0), (floor - top) / (y1 - y0), 4.6);   // 棒式很扁，照寬度放會變得很粗
    const ox = area.x + (area.w - k * (x1 - x0)) / 2 - k * x0, oy = floor - k * y1;
    const at2 = p => [ox + k * p[0], oy + k * p[1]];
    c.strokeStyle = LINE;
    c.lineWidth = 6;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(area.x, floor); c.lineTo(area.x + area.w, floor);
    c.stroke();
    c.strokeStyle = INK;
    c.lineWidth = 6.4 * k;
    c.beginPath();
    for (const line of figure.lines) line.map(at2).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    if (figure.head) {
        const [hx, hy] = at2(figure.head);
        c.lineWidth = 5 * k;
        c.fillStyle = PAPER;
        c.beginPath();
        c.arc(hx, hy, 8.5 * k, 0, 2 * Math.PI);
        c.fill();
        c.stroke();
    }
    if (label && at) {
        const [jx, jy] = at2(at);
        c.fillStyle = GREEN;
        c.beginPath();
        c.arc(jx, jy, 5.4 * k, 0, 2 * Math.PI);
        c.fill();
        c.font = '800 44px ' + FONT;
        const w = c.measureText(label).width + 36, h = 64, gap = 5.4 * k + 12;
        const [lx, ly] = tagSpot({ x: jx, y: jy, w, h, gap }, figure.lines.map(line => line.map(at2)), figure.head ? at2(figure.head) : null, k, { x0: area.x, x1: right, y1: floor - 8 });
        c.fillStyle = GREEN;
        rounded(c, lx, ly, w, h, h / 2);
        text(label, lx + w / 2, ly + 47, 44, 800, '#FFFFFF', 'center');
    }

    // 最下面：三格數字、網站
    c.fillStyle = INK;
    c.fillRect(M, rule, right - M, 6);
    const col = (right - M) / Math.max(1, plan.foot.length);
    plan.foot.forEach((t, i) => {
        text(t.value, M + i * col, rule + 78, fit(t.value, 56, 800, col - 20), 800, INK);
        text(t.label, M + i * col, rule + 122, 32, 600, MUTED);
    });
    text('AI 智慧運動分析', M, CARD.height - 44, 32, 700, INK);
    if (url) text(url, right, CARD.height - 44, fit(url, 30, 500, 560), 500, MUTED, 'right');
    return canvas;
}

export const cardBlob = canvas => new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('畫不出圖片'))), 'image/png'));
