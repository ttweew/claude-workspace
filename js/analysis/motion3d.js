// 3D 動作實驗室（12/1）：重播分析頁把 MediaPipe 的 3D 座標（world landmarks）畫成可以轉著看的立體骨架
// 為什麼：網站一直只用一支鏡頭的平面畫面，側面拍看不到膝蓋有沒有往內夾、身體有沒有往一邊歪（js/analysis/form.js 也寫了做不到）；
//   MediaPipe 其實每一格都有估計的 3D 座標，錄製檔裡也存了，只是以前只拿來量骨頭長度（3D 檢查那一張卡）
// 這裡只有數學（node 測試：tests/motion3d.test.mjs）；畫在 js/ui/lab3d-view.js，按鈕、拖曳在 js/ui/lab3d.js，接進重播在 js/pages/replay.js
//
// MediaPipe 的 3D 座標：單位公尺、原點在兩邊髖關節中間；x 往畫面右邊、y 往下、z 往鏡頭後面（越小越靠近鏡頭）
//   原點跟著髖走，所以「髖怎麼動」在原始座標裡永遠在原點，看不出來
//   改用兩腳踝中間當原點：深蹲、弓箭步的腳踩著不動，身體其他地方怎麼動就看得出來
//   趴著做的（伏地挺身、棒式）用兩手中間（12/23）：手也撐著不動，而且離肩膀近。以前用腳踝，斜著拍、面對手機時腳離鏡頭最遠，AI 猜得最不準：
//   Mendeley 三支手機同時拍 24 個人的伏地挺身，肩膀上下移動側面 20、斜側面 30、正面 34 公分，差到 1.8 倍；改用手、把地板拉平（levelFloor）是 22、25、23 公分
//   （深蹲用腳踝，三支手機的髖部上下移動 31、32、27 公分，本來就差不多）。怎麼算的在 docs/mendeley.md「3D 移動距離」
// 前後深度（z）是 AI 從一個畫面猜的：這裡用網站處理過（平滑＋骨頭長度限制，js/skeleton/world.js）的那一份，
//   算出來的移動距離也標出哪個方向是「鏡頭前後」（AI 估計的，參考就好）
// 上下：假設鏡頭大約水平（y 往下就是重力方向）；手機斜著拍時「上下」會有一點偏

export const POINTS = 33;
const NOSE = 0, L_EAR = 7, R_EAR = 8;
const L_SHOULDER = 11, R_SHOULDER = 12, L_HIP = 23, R_HIP = 24, L_KNEE = 25, R_KNEE = 26;
const L_WRIST = 15, R_WRIST = 16, L_INDEX = 19, R_INDEX = 20, L_ANKLE = 27, R_ANKLE = 28, L_HEEL = 29, R_HEEL = 30, L_TOE = 31, R_TOE = 32;
const LYING = ['pushup', 'plank'];
export const isLying = workoutId => LYING.includes(workoutId);

const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const midOf = (p, a, b) => (p[a] && p[b] ? mid(p[a], p[b]) : null);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// world：analyzeRecording 的 world（每一格 33 點 × x、y、z，處理過的 3D 座標；沒有的是 NaN）
// 第 i 格的 33 點（[x, y, z]，這一點壞掉是 null），整格都沒有回傳 null
export function pointsAt(world, i) {
    if (!world || !Number.isInteger(i) || i < 0 || (i + 1) * POINTS * 3 > world.length) return null;
    const out = new Array(POINTS);
    let any = false;
    for (let j = 0; j < POINTS; j++) {
        const k = (i * POINTS + j) * 3;
        const p = [world[k], world[k + 1], world[k + 2]];
        out[j] = p.every(Number.isFinite) ? p : null;
        if (out[j]) any = true;
    }
    return any ? out : null;
}

// 再平滑一次（只給 3D 動作實驗室畫圖、算移動距離用）：每一點的 x、y、z 各取前後 SMOOTH_S 秒的平均
// 為什麼：錄製時的處理（js/skeleton/world.js）只能看過去的格子（現場要馬上畫），深度的抖動還有幾公分；
//   重播時整段都在手上，可以前後一起平均，不會慢半拍。12/1 用合成深蹲（側面拍、深度雜訊 3 公分、5 下）試：
//   「左右」（側面拍時就是深度方向，其實沒動）量到的假移動從 6.7～12.5 公分降到 2.7～5.2 公分；
//   上下、前後（真的有動）只少 0.2～0.8 公分。前後 0.2 秒時假移動再少一點（1.9～4.4），但上下少到 0.6～1.1 公分；0.3 秒少 1.4～3.5 公分，最低點被削平
// 前後 0.15 秒（整個窗 0.3 秒）：深蹲、伏地挺身一下 1～4 秒，最低點附近的變化比這個慢
export const SMOOTH_S = 0.15;
export function smoothWorld(world, n, times, half = SMOOTH_S) {
    const C = POINTS * 3;
    const out = new Float32Array(world.length).fill(NaN);
    if (!world.length || n * C > world.length) return out;
    const sum = new Float64Array(C), count = new Uint32Array(C);
    const add = (i, sign) => {
        for (let c = 0; c < C; c++) {
            const v = world[i * C + c];
            if (Number.isFinite(v)) {
                sum[c] += sign * v;
                count[c] += sign;
            }
        }
    };
    let lo = 0, hi = 0;
    for (let i = 0; i < n; i++) {
        while (hi < n && times[hi] <= times[i] + half) add(hi++, 1);
        while (times[lo] < times[i] - half) add(lo++, -1);
        // 這一格本來就沒有的點不補（看不到人的時候不要畫出一個平均出來的人）
        for (let c = 0; c < C; c++) {
            if (Number.isFinite(world[i * C + c]) && count[c]) out[i * C + c] = sum[c] / count[c];
        }
    }
    return out;
}

// 原點：兩腳踝中間；趴著做的（lying）是兩手腕中間。只看得到一邊就用那一邊，都沒有回傳 null
export function anchorOf(points, lying = false) {
    if (!points) return null;
    const [a, b] = lying ? [points[L_WRIST], points[R_WRIST]] : [points[L_ANKLE], points[R_ANKLE]];
    return a && b ? mid(a, b) : a || b || null;
}

// 以腳（趴著做的是手）為原點的 33 點：每一點減掉 anchorOf；沒有原點回傳 null
export function footFrame(points, lying = false) {
    const o = anchorOf(points, lying);
    return o ? points.map(p => (p ? sub(p, o) : null)) : null;
}

// 趴著做的動作把地板拉平（12/23）：手和腳都撐在地上，AI 估計的 3D 裡腳卻比手高（側面 9 公分、斜側面 21 公分，手機沒擺平也會），
//   畫出來手會陷到地板下面、或腳飄在空中。整段看「手到腳」平均斜了幾度，全部轉回來；斜超過 MAX_TILT 多半是骨架亂掉，不轉
export const MAX_TILT = 35 * Math.PI / 180;
export function levelFloor(world, n) {
    const tilts = [];
    for (let i = 0; i < n; i++) {
        const p = pointsAt(world, i), hand = p && anchorOf(p, true), foot = p && midOf(p, L_TOE, R_TOE);
        if (hand && foot) tilts.push(sub(foot, hand));
    }
    if (!tilts.length) return world;
    const part = k => quantile(tilts.map(v => v[k]).sort((a, b) => a - b), 0.5), [x, y, z] = [part(0), part(1), part(2)], flat = Math.hypot(x, z), tilt = Math.atan2(y, flat);
    if (!(flat > 0.2) || Math.abs(tilt) > MAX_TILT) return world;
    // 在「往腳的水平方向」和「上下」這個平面裡轉 -tilt
    const [dx, dz] = [x / flat, z / flat], c = Math.cos(tilt), s = Math.sin(tilt), out = new Float32Array(world.length);
    for (let k = 0; k < world.length; k += 3) {
        const along = world[k] * dx + world[k + 2] * dz, up = world[k + 1], turned = along * c + up * s - along;
        out[k] = world[k] + turned * dx;
        out[k + 1] = up * c - along * s;
        out[k + 2] = world[k + 2] + turned * dz;
    }
    return out;
}

// 軌跡可以選的點：兩邊中間的點（髖、肩）比較穩；左右膝、手腕給看單邊
// of(points)：從 33 點拿出那一點（[x, y, z]），拿不到是 null
export const TRACKS = {
    hip: { name: '髖部（兩邊中間）', of: p => midOf(p, L_HIP, R_HIP) },
    shoulder: { name: '肩膀（兩邊中間）', of: p => midOf(p, L_SHOULDER, R_SHOULDER) },
    leftKnee: { name: '左膝', of: p => p[L_KNEE] },
    rightKnee: { name: '右膝', of: p => p[R_KNEE] },
    leftWrist: { name: '左手腕', of: p => p[L_WRIST] },
    rightWrist: { name: '右手腕', of: p => p[R_WRIST] }
};
export const TRACK_IDS = Object.keys(TRACKS);
// 外面來的值（選單、localStorage）先比對清單，不直接拿去查物件（'constructor' 這種名字查得到東西）
export const isTrack = id => TRACK_IDS.includes(id);
// 每個動作預設看哪一點：伏地挺身看肩膀（手撐著不動、身體上下），其他看髖
export const trackFor = workoutId => (workoutId === 'pushup' ? 'shoulder' : 'hip');

// 角度的中間值（弧度）：先算平均方向當基準，每個角度換成和基準差多少（-π～π）再取中間值，不怕幾格方向估錯
function medianAngle(angles) {
    const base = Math.atan2(angles.reduce((s, a) => s + Math.sin(a), 0), angles.reduce((s, a) => s + Math.cos(a), 0));
    const diffs = angles.map(a => Math.atan2(Math.sin(a - base), Math.cos(a - base))).sort((x, y) => x - y);
    const m = diffs.length >> 1;
    return base + (diffs.length % 2 ? diffs[m] : (diffs[m - 1] + diffs[m]) / 2);
}

// 人面向哪裡：整段錄影「左髖 − 右髖」加「左肩 − 右肩」在地面上的方向（不管上下），取中間值
// 回傳 { left, forward, up }（長度 1 的 [x, y, z]）；up 是 [0, -1, 0]（y 往下）
// forward = left × up：站著面對鏡頭時左邊在畫面右邊（+x），前面是 -z（往鏡頭）；趴著（伏地挺身、棒式）時是頭的方向
// 沒有任何一格看得到髖或肩回傳 null
export function bodyAxes(world, n) {
    const angles = [];
    for (let i = 0; i < n; i++) {
        const p = pointsAt(world, i);
        if (!p) continue;
        let x = 0, z = 0;
        for (const [a, b] of [[L_HIP, R_HIP], [L_SHOULDER, R_SHOULDER]]) {
            if (p[a] && p[b]) {
                x += p[a][0] - p[b][0];
                z += p[a][2] - p[b][2];
            }
        }
        if (Math.hypot(x, z) > 1e-6) angles.push(Math.atan2(z, x));
    }
    if (!angles.length) return null;
    const a = medianAngle(angles);
    const left = [Math.cos(a), 0, Math.sin(a)];
    return { left, forward: [left[2], 0, -left[0]], up: [0, -1, 0] };
}

// 視角：{ yaw（繞垂直軸轉幾度，弧度）, pitch（往下看幾度，弧度；0 平視、π/2 從正上方往下看）}
// 'angle'：斜前方（一打開就看得出是立體的）；'front'：站在人的正前方（伏地挺身、棒式是頭那一邊）；
// 'side'：側面、人面向畫面右邊（和示範動畫一樣）；'top'：從正上方往下看，人的前面朝畫面下方；'camera'：和錄影的鏡頭一樣
export const VIEW_IDS = ['angle', 'front', 'side', 'top', 'camera'];
export const isView = id => VIEW_IDS.includes(id);
export const VIEW_NAMES = { angle: '斜前方', front: '正面', side: '側面', top: '上面', camera: '鏡頭' };
// 正面、側面稍微從上面往下看 10°：地上的格子才看得出是平的（完全平視時地板變成一條線）
const TILT = 10 * Math.PI / 180;
// 斜前方：從正面往人的右前方轉 40°、從上面往下看 20°（人面向畫面右前方，和側面的方向一致）
const ANGLE_YAW = 40 * Math.PI / 180, ANGLE_PITCH = 20 * Math.PI / 180;
export function presetView(id, axes) {
    if (!axes || !isView(id) || id === 'camera') return { yaw: 0, pitch: 0 };
    const [fx, , fz] = axes.forward;
    const front = Math.atan2(fx, -fz);
    if (id === 'side') return { yaw: Math.atan2(fz, fx), pitch: TILT };
    if (id === 'angle') return { yaw: front - ANGLE_YAW, pitch: ANGLE_PITCH };
    return { yaw: front, pitch: id === 'top' ? Math.PI / 2 : TILT };
}
export const MIN_PITCH = -20 * Math.PI / 180;   // 最多從下面往上看 20°（再低就鑽到地板下面了）
export const MAX_PITCH = Math.PI / 2;           // 最多從正上方往下看
export const clampPitch = pitch => Math.min(MAX_PITCH, Math.max(MIN_PITCH, pitch));

// 轉到視角：先繞垂直軸轉 yaw，再往下看 pitch；回傳 [左右, 上下（往下為正）, 前後（越大越遠）]
export function rotate(p, view) {
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
    const x = p[0] * cy + p[2] * sy;
    const z = -p[0] * sy + p[2] * cy;
    const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    return [x, p[1] * cp - z * sp, p[1] * sp + z * cp];
}

// 排序好的陣列取第 q 分位
function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const k = (sorted.length - 1) * q, lo = Math.floor(k), hi = Math.ceil(k);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (k - lo);
}

// 整段錄影的場景（只算一次）：{ axes, center（轉的中心）, radius（身體加動作的範圍，畫面縮放用）, floor（地板的 y）, frames（看了幾格）}
// 都以腳為原點（footFrame；lying 是以手為原點）；範圍用 2%～98% 的點，不怕幾格跳開；地板是腳跟、腳尖（趴著做的加上手）最低的地方（y 往下，取大的）
// 只是決定畫面怎麼擺：最多平均挑 SCENE_FRAMES 格來看（20 分鐘的檔案有 3 萬多格，全部排序手機上要好幾秒）
export const SCENE_FRAMES = 3000;
export function sceneOf(world, n, lying = false) {
    const axes = bodyAxes(world, n);
    if (!axes) return null;
    const xs = [], ys = [], zs = [], floors = [];
    let frames = 0;
    const step = Math.max(1, Math.ceil(n / SCENE_FRAMES));
    for (let i = 0; i < n; i += step) {
        const p = pointsAt(world, i);
        const f = p && footFrame(p, lying);
        if (!f) continue;
        frames++;
        for (const q of f) {
            if (!q) continue;
            xs.push(q[0]);
            ys.push(q[1]);
            zs.push(q[2]);
        }
        const feet = [L_HEEL, R_HEEL, L_TOE, R_TOE, ...(lying ? [L_WRIST, R_WRIST, L_INDEX, R_INDEX] : [])].map(j => f[j]).filter(Boolean).map(q => q[1]);
        if (feet.length) floors.push(Math.max(...feet));
    }
    if (!frames) return null;
    const box = values => {
        values.sort((a, b) => a - b);
        return [quantile(values, 0.02), quantile(values, 0.98)];
    };
    const [bx, by, bz] = [box(xs), box(ys), box(zs)];
    const center = [(bx[0] + bx[1]) / 2, (by[0] + by[1]) / 2, (bz[0] + bz[1]) / 2];
    const radius = Math.max(0.3, Math.hypot(bx[1] - bx[0], by[1] - by[0], bz[1] - bz[0]) / 2);
    floors.sort((a, b) => a - b);
    return { axes, center, radius, floor: floors.length ? quantile(floors, 0.5) : by[1], frames };
}

// 頭：兩耳中間（看不到耳朵用鼻子），畫一個圓
export function headOf(points) {
    return midOf(points, L_EAR, R_EAR) || points[NOSE] || null;
}

// 一段時間的軌跡：第 from～to 格（含）trackId 那一點的位置（以腳為原點；lying 是以手為原點），[{ i, p }]；拿不到的格子跳過
export function trackPoints(world, from, to, trackId, lying = false) {
    if (!isTrack(trackId)) return [];
    const out = [];
    for (let i = Math.max(0, from); i <= to; i++) {
        const p = pointsAt(world, i);
        const f = p && footFrame(p, lying);
        const q = f && TRACKS[trackId].of(f);
        if (q) out.push({ i, p: q });
    }
    return out;
}

// 軌跡往三個方向各移動多少（公尺，最大減最小）：{ up（上下）, forward（前後）, left（左右）}
// guessed：哪些方向大半是鏡頭的前後（深度是 AI 從一個畫面猜的）：那個方向和鏡頭前後（z 軸）夾角小於 60° 就算
//   （cos 60° = 0.5：斜 45° 拍時前後、左右兩個方向都有一半是深度，都算猜的）
// 點不到 2 個回傳 null
export const GUESS_COS = 0.5;
export function travelOf(track, axes) {
    if (!axes || !Array.isArray(track) || track.length < 2) return null;
    const range = axis => {
        let lo = Infinity, hi = -Infinity;
        for (const { p } of track) {
            const v = dot(p, axis);
            if (v < lo) lo = v;
            if (v > hi) hi = v;
        }
        return hi - lo;
    };
    const guessed = ['forward', 'left'].filter(k => Math.abs(axes[k][2]) > GUESS_COS);
    return { up: range(axes.up), forward: range(axes.forward), left: range(axes.left), guessed };
}

// 選到的那一格屬於哪一下：在某一下的開始、結束之間就是那一下（reps 的時間是秒，和 times 一樣）；不在任何一下裡回傳 null
export function repAt(reps, t) {
    if (!Array.isArray(reps) || !Number.isFinite(t)) return null;
    return reps.find(r => r && Number.isFinite(r.start) && Number.isFinite(r.end) && t >= r.start && t <= r.end) || null;
}

// 軌跡要畫哪一段：在某一下裡就是那一下（從開始到結束）；不在任何一下裡就是前後各 WINDOW_S 秒
export const WINDOW_S = 1.5;
export function trackRange(times, cursor, reps) {
    const n = times.length;
    if (!n) return null;
    const t = times[Math.min(n - 1, Math.max(0, cursor))];
    const rep = repAt(reps, t);
    const [a, b] = rep ? [rep.start, rep.end] : [t - WINDOW_S, t + WINDOW_S];
    // times 是由小到大排好的：找 a、b 對應的格子
    const first = lowerIndex(times, a), last = Math.max(first, lowerIndex(times, b + 1e-9) - 1);
    return { from: first, to: Math.min(n - 1, last), rep };
}
function lowerIndex(sorted, v) {
    let lo = 0, hi = sorted.length;
    while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (sorted[m] < v) lo = m + 1;
        else hi = m;
    }
    return lo;
}

// 移動距離那一句：「第 3 下 髖部（兩邊中間）移動：上下 28、前後 5 公分（左右是鏡頭前後的方向，AI 猜的深度不準，不列出）」
// 猜的方向不寫數字：合成深蹲側面拍時，「左右」明明沒動，深度的雜訊就會量出 3～6 公分，寫出來會被當真
// rep：這一下（repAt 的結果；棒式是這一次撐，有 seconds）；沒有是 null：寫「這 3 秒」（選到的時間前後各 1.5 秒）
export function travelLine(travel, trackId, rep) {
    if (!travel || !isTrack(trackId)) return '';
    const cm = v => Math.round(v * 100);
    const names = { up: '上下', forward: '前後', left: '左右' };
    const which = rep && Number.isInteger(rep.n) ? '第 ' + rep.n + (Number.isFinite(rep.seconds) ? ' 次' : ' 下') : '這 ' + (WINDOW_S * 2) + ' 秒';
    const sure = ['up', 'forward', 'left'].filter(k => !travel.guessed.includes(k));
    let line = which + ' ' + TRACKS[trackId].name + '移動：' + sure.map(k => names[k] + ' ' + cm(travel[k])).join('、') + ' 公分';
    if (travel.guessed.length) line += '（' + travel.guessed.map(k => names[k]).join('、') + '是鏡頭前後的方向，AI 猜的深度不準，不列出）';
    return line;
}
