// 3D 動作實驗室的畫圖（12/1，數學在 js/analysis/motion3d.js、操作在 js/ui/lab3d.js）
// 畫的順序：地上的格子和「前」的箭頭 → 軌跡 → 骨架（遠的骨頭先畫，近的蓋在上面）→ 軌跡上現在的位置
// 用一般的畫布（2D）自己算投影，不用 WebGL：33 個點、十幾根骨頭，手機上每一格不到 1 毫秒，也不用載入任何外部程式
import { rotate, headOf } from '../analysis/motion3d.js';

// 骨頭：[a, b, 哪一邊]（'L' 左、'R' 右、'C' 中間：肩膀、髖的連線）
const BONES = [
    [11, 12, 'C'], [23, 24, 'C'], [11, 23, 'L'], [12, 24, 'R'],
    [11, 13, 'L'], [13, 15, 'L'], [12, 14, 'R'], [14, 16, 'R'],
    [23, 25, 'L'], [25, 27, 'L'], [27, 29, 'L'], [29, 31, 'L'], [27, 31, 'L'],
    [24, 26, 'R'], [26, 28, 'R'], [28, 30, 'R'], [30, 32, 'R'], [28, 32, 'R']
];
// 畫小圓點的關節：肩、肘、腕、髖、膝、踝
const JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const SIDE = j => (j % 2 ? 'L' : 'R');   // MediaPipe 的編號：左邊是奇數、右邊是偶數（11 以後）
// 顏色：左半身橘、右半身青（和 MediaPipe 自己畫骨架的習慣一樣），中間淡灰；畫布的底色是深灰，對比都在 4.5 以上
export const SIDE_COLORS = { L: '#FF9F43', R: '#2ED3E6', C: '#C9D1DC' };
export const TRACK_RGB = '255, 200, 87';   // 軌跡：金色（rgba 用），和左右的顏色分得開
const GRID = 0.25;                          // 地上的格子一格 25 公分
const GRID_COLOR = 'rgba(255, 255, 255, 0.09)';
const ARROW_COLOR = 'rgba(255, 255, 255, 0.45)';
const HEAD_R = 0.1;                         // 頭的半徑（公尺，大約）
const MARGIN = 14;                          // 畫布四邊留的空間（CSS 像素）

// opts：{ scene（sceneOf）, view（{ yaw, pitch }）, points（這一格以腳（趴著做的是手）為原點的 33 點，沒有是 null）, seen(j)（第 j 點畫面上看得到）,
//         track（[{ i, p }]，以腳為原點）, now（目前第幾格）, width、height（CSS 像素）, dpr（像素密度）}
export function drawLab(ctx, { scene, view, points, seen = () => true, track = [], now = -1, width, height, dpr = 1 }) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!scene) return;
    // 正投影（不做近大遠小）：轉到任何角度身體都一樣大，量起來不會騙人；身體加動作的範圍剛好塞進畫布
    const scale = Math.max(1, Math.min(width, height) / 2 - MARGIN) / scene.radius;
    const c = scene.center;
    const project = p => {
        const q = rotate([p[0] - c[0], p[1] - c[1], p[2] - c[2]], view);
        return [width / 2 + q[0] * scale, height / 2 + q[1] * scale, q[2]];
    };
    drawFloor(ctx, scene, project);
    drawTrack(ctx, track, now, project);
    if (points) drawBody(ctx, points, seen, project, scale);
    // 軌跡上現在的位置：金色圓點、深色外框（疊在骨架上也看得到）
    const here = track.find(q => q.i === now);
    if (here) {
        const [x, y] = project(here.p);
        ctx.fillStyle = 'rgb(' + TRACK_RGB + ')';
        ctx.strokeStyle = '#17191B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
}

// 地板：沿著人的前後、左右方向畫格子；中間一支箭頭指向人面向的「前」
function drawFloor(ctx, scene, project) {
    const { axes, center, radius, floor } = scene;
    const F = axes.forward, L = axes.left;
    const half = Math.ceil(radius / GRID) * GRID;
    const at = (f, l) => [center[0] + F[0] * f + L[0] * l, floor, center[2] + F[2] * f + L[2] * l];
    ctx.lineWidth = 1;
    ctx.strokeStyle = GRID_COLOR;
    ctx.beginPath();
    for (let k = -half; k <= half + 1e-9; k += GRID) {
        for (const [a, b] of [[at(-half, k), at(half, k)], [at(k, -half), at(k, half)]]) {
            const [x1, y1] = project(a), [x2, y2] = project(b);
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
        }
    }
    ctx.stroke();
    // 「前」的箭頭：從中間往前半個範圍
    const from = project(at(0, 0)), to = project(at(half * 0.6, 0));
    const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy);
    ctx.strokeStyle = ctx.fillStyle = ARROW_COLOR;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.lineTo(to[0], to[1]);
    ctx.stroke();
    // 從正前方看時箭頭縮成一個點（直直指向你）：不畫箭頭的尖端，只寫「前」
    if (len > 8) {
        const ux = dx / len, uy = dy / len, s = Math.min(9, len * 0.4);
        ctx.beginPath();
        ctx.moveTo(to[0], to[1]);
        ctx.lineTo(to[0] - ux * s - uy * s * 0.6, to[1] - uy * s + ux * s * 0.6);
        ctx.lineTo(to[0] - ux * s + uy * s * 0.6, to[1] - uy * s - ux * s * 0.6);
        ctx.closePath();
        ctx.fill();
    }
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ux = len > 8 ? dx / len : 0, uy = len > 8 ? dy / len : -1;
    ctx.fillText('前', to[0] + ux * 14, to[1] + uy * 14);
}

// 軌跡：整段淡淡的，已經走過的（到現在這一格）亮一點
function drawTrack(ctx, track, now, project) {
    if (!track || track.length < 2) return;
    const pts = track.map(q => [q.i, ...project(q.p)]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [alpha, width, keep] of [[0.3, 2, () => true], [0.95, 3, q => q[0] <= now]]) {
        const part = pts.filter(keep);
        if (part.length < 2) continue;
        ctx.strokeStyle = 'rgba(' + TRACK_RGB + ', ' + alpha + ')';
        ctx.lineWidth = width;
        ctx.beginPath();
        part.forEach((q, k) => (k ? ctx.lineTo(q[1], q[2]) : ctx.moveTo(q[1], q[2])));
        ctx.stroke();
    }
}

// 骨架：遠的骨頭先畫；畫面上看不到的關節（3D 座標是 AI 猜的）畫成虛線、淡一點
function drawBody(ctx, points, seen, project, scale) {
    const at = points.map(p => (p ? project(p) : null));
    const bones = BONES.filter(([a, b]) => at[a] && at[b])
        .map(([a, b, side]) => ({ a, b, side, depth: (at[a][2] + at[b][2]) / 2, sure: seen(a) && seen(b) }))
        .sort((p, q) => q.depth - p.depth);
    ctx.lineCap = 'round';
    for (const bone of bones) {
        ctx.strokeStyle = SIDE_COLORS[bone.side];
        ctx.globalAlpha = bone.sure ? 1 : 0.6;
        ctx.lineWidth = bone.sure ? 3.5 : 2.5;
        ctx.setLineDash(bone.sure ? [] : [6, 5]);
        ctx.beginPath();
        ctx.moveTo(at[bone.a][0], at[bone.a][1]);
        ctx.lineTo(at[bone.b][0], at[bone.b][1]);
        ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const j of JOINTS) {
        if (!at[j]) continue;
        ctx.globalAlpha = seen(j) ? 1 : 0.6;
        ctx.fillStyle = SIDE_COLORS[SIDE(j)];
        ctx.beginPath();
        ctx.arc(at[j][0], at[j][1], 3.5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    const head = headOf(points);
    if (head) {
        const [x, y] = project(head);
        ctx.strokeStyle = SIDE_COLORS.C;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(5, HEAD_R * scale), 0, Math.PI * 2);
        ctx.stroke();
    }
}
