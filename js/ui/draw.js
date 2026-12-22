// 在畫布上畫骨架（編號標籤在 labels.js）
// 自己畫，不用 MediaPipe 的畫圖工具：AI 改在背景執行緒運算後，主畫面就不需要載入 MediaPipe
// 同樣顏色、粗細的線和點各合成一次畫完，比一條一條畫省時間

import { isVisible, isMainJoint } from '../skeleton/landmarks.js';

// 骨架連線：MediaPipe PoseLandmarker.POSE_CONNECTIONS（33 點之間的 35 條線）
export const CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
    [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21], [17, 19],
    [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20],
    [11, 23], [12, 24], [23, 24], [23, 25], [24, 26], [25, 27], [26, 28],
    [27, 29], [28, 30], [29, 31], [30, 32], [27, 31], [28, 32]
];
const BODY = CONNECTIONS.filter(([a, b]) => isMainJoint(a) && isMainJoint(b));
const DETAIL = CONNECTIONS.filter(([a, b]) => !(isMainJoint(a) && isMainJoint(b)));

// 顏色（12/22 第二輪打磨 2）：線是粉筆白、關節是綠點，紅色只留給做錯的部位。
//   以前關節一直是紅點，做錯也畫紅線，紅色就不像警告了；螢光綠的線在草地、瑜珈墊上又看不清楚
//   每一條線、每一個點外面都有一圈深色的邊：白牆、逆光、花的背景上都看得到
const LINE = '#EDEBE6', JOINT = '#3DC98A', EDGE = 'rgba(19, 20, 22, 0.6)', CENTER = '#1E90FF';
const WRONG = '#FF3B3B';   // 做錯的部位：粗紅線，兩端的關節也是紅的

// 一組線：兩端都看得到才畫
function lines(ctx, points, pairs, visible, color, width) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.beginPath();
    for (const [a, b] of pairs) {
        if (!visible[a] || !visible[b]) continue;
        ctx.moveTo(points[a].x * w, points[a].y * h);
        ctx.lineTo(points[b].x * w, points[b].y * h);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
}

// 一組點：實心圓；edge 是外面那圈深色邊的寬度（0 是不畫）
function dots(ctx, points, color, radius, edge = 0) {
    if (!points.length) return;
    const w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.beginPath();
    for (const p of points) {
        const x = p.x * w, y = p.y * h;
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, Math.PI * 2);
    }
    if (edge) {
        ctx.strokeStyle = EDGE;
        ctx.lineWidth = edge * 2;
        ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
}

// 畫出骨架。只畫真的看得到的點；連線兩端都看得到才畫，不在畫面裡的部位不會出現猜出來的點
// 臉、手指、腳尖的點很密集，畫小一點、線細一點，才不會在臉上糊成一團；主要關節維持顯眼
// scale：螢幕像素密度；線條粗細以螢幕上看到的大小為準，任何裝置看起來都一樣粗
// red：做錯的部位（js/analysis/form.js），這些連線改成粗的紅線，一眼看出哪裡要調整
// numbered：打開「編號」時，自己算出的軀幹（肩膀中心 → 髖部中心）也畫出來（藍色），標籤才對得到點；平常不畫，側面拍時會疊在肩膀和髖部上
export function drawSkeleton(ctx, landmarks, derived, scale = 1, red = [], numbered = false) {
    const visible = landmarks.map(isVisible);
    const wrong = new Set(red.filter(([a, b]) => visible[a] && visible[b]).flat());
    const pick = test => landmarks.filter((p, i) => visible[i] && test(i));
    ctx.save();
    ctx.lineCap = 'round';
    lines(ctx, landmarks, BODY, visible, EDGE, 6.5 * scale);
    lines(ctx, landmarks, DETAIL, visible, LINE, 1.5 * scale);
    lines(ctx, landmarks, BODY, visible, LINE, 3.5 * scale);
    if (red.length) {
        lines(ctx, landmarks, red, visible, EDGE, 11 * scale);
        lines(ctx, landmarks, red, visible, WRONG, 8 * scale);
    }
    dots(ctx, pick(i => !isMainJoint(i)), LINE, (numbered ? 3 : 2) * scale);
    dots(ctx, pick(i => isMainJoint(i) && !wrong.has(i)), JOINT, 4.5 * scale, 1.5 * scale);
    dots(ctx, pick(i => wrong.has(i)), WRONG, 6 * scale, 1.5 * scale);
    if (numbered) {
        const trunk = [derived.SHOULDER_CENTER, derived.HIP_CENTER], seen = trunk.map(isVisible);
        lines(ctx, trunk, [[0, 1]], seen, CENTER, 3 * scale);
        dots(ctx, trunk.filter((p, i) => seen[i]), CENTER, 5 * scale, 1.5 * scale);
    }
    ctx.restore();
}

// 重心（js/analysis/balance.js，10/24）：重心的記號（黃黑相間的圓，工程圖上重心的畫法）、往下到腳底的虛線、腳底從腳跟到腳尖那一段
// 一眼看出重心在腳的哪裡；顏色避開骨架的白、綠和做錯的粗紅線
// b：balanceOf 的結果；at(x, y)：比例座標 → 畫布上的位置（重播分析要鏡像、畫布大小不同，所以由呼叫的地方決定）
const GOLD = '#FFC83D', DARK = '#1A1A1A';
export function drawBalance(ctx, b, scale = 1, at = (x, y) => [x * ctx.canvas.width, y * ctx.canvas.height]) {
    const [x, y] = at(b.x, b.y), [, floor] = at(b.x, b.floor);
    ctx.save();
    ctx.lineCap = 'round';
    if (b.heelX !== null && b.toeX !== null) {
        ctx.beginPath();
        ctx.moveTo(at(b.heelX, b.floor)[0], floor + 4 * scale);
        ctx.lineTo(at(b.toeX, b.floor)[0], floor + 4 * scale);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 4 * scale;
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, floor + 4 * scale);
    ctx.setLineDash([6 * scale, 5 * scale]);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
    ctx.setLineDash([]);
    // 虛線碰到腳底的地方
    ctx.beginPath();
    ctx.arc(x, floor + 4 * scale, 3.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = GOLD;
    ctx.fill();
    const r = 7 * scale;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.fillStyle = DARK;
    for (const start of [0, Math.PI]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, r, start, start + Math.PI / 2);
        ctx.closePath();
        ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 1.5 * scale;
    ctx.stroke();
    ctx.restore();
}
