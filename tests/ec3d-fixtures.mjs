// EC3D 工具的測試資料（12/5）：自己做的 3D 火柴人（BODY_25 的 25 點），不是 EC3D 的真資料（那份沒有授權條款，不放進 repo）
// 先在「真的世界」排好姿勢（地板高度 0、x 左右（+ 是人的左邊）、y 前後（+ 是前面）、z 上下；單位和 EC3D 一樣，站直時頭到腳約 0.56），
// 再照作者的做法每一格轉成「髖部中心在原點、脊椎朝正上方」（author）：tools/ec3d-convert.mjs 要把地板找回來
import { BODY25 as B } from '../tools/ec3d-convert.mjs';

// 骨頭長度（單位同上；照 EC3D 量到的大約值）
export const LEN = { thigh: 0.13, shank: 0.13, ankle: 0.025, toe: 0.06, heelBack: 0.02, heelUp: 0.012, torso: 0.195, hipHalf: 0.03, shHalf: 0.05, arm: 0.17 };

// 已知髖部 h、腳踝 a（[前後, 上下]），大腿、小腿等長 → 膝蓋（往前彎的那一個；腿伸不到時膝蓋在兩點連線上，等於伸直）
export function kneeOf(h, a) {
    const t = LEN.thigh, s = LEN.shank;
    const dy = a[0] - h[0], dz = a[1] - h[1];
    const d = Math.hypot(dy, dz);
    const dd = Math.min(d, t + s - 1e-9);
    const along = (t * t - s * s + dd * dd) / (2 * dd);
    const perp = Math.sqrt(Math.max(0, t * t - along * along));
    const uy = dy / d, uz = dz / d;
    // 髖部 → 腳踝往下時，(−uz, uy) 朝前
    return [h[0] + uy * along - uz * perp, h[1] + uz * along + uy * perp];
}

// 一隻腳：ankle（[前後, 上下]）、腳掌平放（flat）或只有腳尖著地（腳跟往上翹，弓箭步的後腳、棒式）
function foot(ankle, flat) {
    if (flat) return { heel: [ankle[0] - LEN.heelBack, LEN.heelUp], toe: [ankle[0] + LEN.toe, 0] };
    return { heel: [ankle[0] - LEN.heelBack, ankle[1] + 0.01], toe: [ankle[0] + 0.035, 0] };
}

// 側面的關節（[前後, 上下]）→ 25 點的 3D 座標（左右兩邊各往外 hipHalf、shHalf）
//   legs：{ L: { hip?, knee, ankle, heel, toe }, R: {…} }；hip、neck 是髖部中心、脖子；head：鼻子往前多少
function assemble({ hip, neck, legs, wrist, elbow }) {
    const p = Array.from({ length: 25 }, () => [0, 0, 0]);
    const put = (j, x, yz) => { p[j] = [x, yz[0], yz[1]]; };
    put(B.mHip, 0, hip);
    put(B.lHip, LEN.hipHalf, hip);
    put(B.rHip, -LEN.hipHalf, hip);
    put(B.neck, 0, neck);
    put(B.lSh, LEN.shHalf, neck);
    put(B.rSh, -LEN.shHalf, neck);
    // 頭：沿著脊椎再往上 0.06、往前 0.03（臉朝前）
    const sy = neck[0] - hip[0], sz = neck[1] - hip[1], sl = Math.hypot(sy, sz);
    const up = [sy / sl, sz / sl], fwd = [up[1], -up[0]];
    const head = (a, f) => [neck[0] + up[0] * a + fwd[0] * f, neck[1] + up[1] * a + fwd[1] * f];
    put(B.nose, 0, head(0.06, 0.03));
    put(B.lEye, 0.01, head(0.07, 0.025));
    put(B.rEye, -0.01, head(0.07, 0.025));
    put(B.lEar, 0.025, head(0.065, -0.005));
    put(B.rEar, -0.025, head(0.065, -0.005));
    put(B.lEl, LEN.shHalf, elbow);
    put(B.rEl, -LEN.shHalf, elbow);
    put(B.lWr, LEN.shHalf, wrist);
    put(B.rWr, -LEN.shHalf, wrist);
    for (const [side, x, j] of [['L', LEN.hipHalf, { kn: B.lKn, an: B.lAn, heel: B.lHeel, big: B.lBig, small: B.lSmall }],
        ['R', -LEN.hipHalf, { kn: B.rKn, an: B.rAn, heel: B.rHeel, big: B.rBig, small: B.rSmall }]]) {
        const leg = legs[side];
        put(j.kn, x, leg.knee);
        put(j.an, x, leg.ankle);
        put(j.heel, x, leg.heel);
        put(j.big, x - 0.005, leg.toe);
        put(j.small, x + 0.02, [leg.toe[0] - 0.01, leg.toe[1]]);
    }
    return p;
}

// 作者的做法：髖部中心放在原點，繞左右的軸轉到脊椎（脖子 − 髖部中心）沒有前後的分量
export function author(world) {
    const h = world[B.mHip];
    const moved = world.map(q => [q[0] - h[0], q[1] - h[1], q[2] - h[2]]);
    const s = moved[B.neck];
    const th = Math.atan2(s[1], s[2]);
    const c = Math.cos(th), si = Math.sin(th);
    return moved.map(([x, y, z]) => [x, c * y - si * z, si * y + c * z]);
}

const ease = u => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, u)))) / 2;   // 0 → 1，頭尾慢
const rad = d => d * Math.PI / 180;

// 深蹲：站直 → 蹲到最低（小腿往前傾 shankDeg、上身前傾 leanDeg、膝蓋約 180 − 小腿 − 大腿的角度）→ 站直；兩腳平放
// 回傳 { world, frames（作者的樣子）, lean（每一格真的上身前傾幾度） }
export function squat({ n = 60, shankDeg = 35, thighDeg = 85, leanDeg = 30 } = {}) {
    const world = [], lean = [];
    for (let i = 0; i < n; i++) {
        const k = ease(i < n / 2 ? i / (n / 2) : (n - 1 - i) / (n / 2 - 1));
        const a = rad(shankDeg * k), b = rad(thighDeg * k), c = rad(leanDeg * k);
        const ankle = [0, LEN.ankle];
        const knee = [ankle[0] + LEN.shank * Math.sin(a), ankle[1] + LEN.shank * Math.cos(a)];
        const hip = [knee[0] - LEN.thigh * Math.sin(b), knee[1] + LEN.thigh * Math.cos(b)];
        const neck = [hip[0] + LEN.torso * Math.sin(c), hip[1] + LEN.torso * Math.cos(c)];
        const leg = { knee, ankle, ...foot(ankle, true) };
        // 手往前平舉
        const wrist = [neck[0] + LEN.arm, neck[1] - 0.02], elbow = [neck[0] + LEN.arm / 2, neck[1] - 0.01];
        world.push(assemble({ hip, neck, legs: { L: leg, R: leg }, wrist, elbow }));
        lean.push(leanDeg * k);
    }
    return { world, frames: world.map(author), lean };
}

// 弓箭步（往前跨一步再退回來，和 EC3D 一樣）：左腳往前跨 step、蹲下去時髖部到 hipAt（[前後, 上下]）、上身前傾 leanDeg
// 前膝會不會超過腳尖看 hipAt：髖部越前面，前腳的小腿越往前傾
export function lunge({ n = 100, step = 0.22, hipAt = [0.08, 0.14], leanDeg = 15 } = {}) {
    const world = [];
    const backAnkle = [0, LEN.ankle];
    const top = LEN.ankle + LEN.thigh + LEN.shank;
    for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        // 0～0.25 跨出去、0.25～0.5 蹲下去、0.5～0.75 起來、0.75～1 退回來
        const out = u < 0.5 ? ease(u / 0.25) : ease((1 - u) / 0.25);
        const down = u < 0.5 ? ease((u - 0.25) / 0.25) : ease((0.75 - u) / 0.25);
        const fy = step * out;
        const lift = out > 0 && out < 1 ? 0.03 * Math.sin(Math.PI * out) : 0;
        const frontAnkle = [fy, LEN.ankle + lift];
        // 站著時髖部在兩腳中間、腿伸直；蹲下去時往 hipAt 移
        const standHip = [fy / 2, Math.sqrt(Math.max(0, (top - LEN.ankle) ** 2 - (fy / 2) ** 2)) + LEN.ankle - 0.005];
        const hip = [standHip[0] + (hipAt[0] - standHip[0]) * down, standHip[1] + (hipAt[1] - standHip[1]) * down];
        const c = rad(leanDeg * down);
        const neck = [hip[0] + LEN.torso * Math.sin(c), hip[1] + LEN.torso * Math.cos(c)];
        // 後腳（右）：跨開時腳跟翹起來、只有腳尖著地；兩腳併攏時平放
        const back = { ankle: [backAnkle[0], LEN.ankle + 0.02 * out], ...foot([backAnkle[0], LEN.ankle + 0.02 * out], out < 0.5) };
        back.knee = kneeOf(hip, back.ankle);
        const front = { ankle: frontAnkle, ...foot(frontAnkle, true) };
        if (lift) { front.heel[1] += lift; front.toe[1] += lift; }
        front.knee = kneeOf(hip, front.ankle);
        const wrist = [hip[0] + 0.02, hip[1] + 0.02], elbow = [neck[0] + 0.01, neck[1] - 0.08];   // 手插腰
        world.push(assemble({ hip, neck, legs: { L: front, R: back }, wrist, elbow }));
    }
    return { world, frames: world.map(author) };
}

// 棒式（直手臂，手掌撐地；EC3D 的樣子）：腳尖在 y = 0、肩膀在手的正上方；sag：髖部離「肩到腳踝的直線」多遠
// （以這條線的長度為 1，正的是往下凹，和 js/analysis/form.js 的 hipSag 一樣）
export function plank({ n = 60, sag = 0 } = {}) {
    const world = [];
    for (let i = 0; i < n; i++) {
        const wob = 0.002 * Math.sin(i / 5);   // 一點點晃動
        const ankle = [-0.035, 0.03], toe = [0, 0], heel = [-0.05, 0.045];
        const neck = [0.43, 0.2 + wob];
        const ly = neck[0] - ankle[0], lz = neck[1] - ankle[1], L = Math.hypot(ly, lz);
        // 線的法向量取往下（地板那邊）
        const ny = lz / L, nz = -ly / L;
        const hip = [(ankle[0] + neck[0]) / 2 + ny * sag * L, (ankle[1] + neck[1]) / 2 + nz * sag * L];
        const knee = [(hip[0] + ankle[0]) / 2, (hip[1] + ankle[1]) / 2];
        const leg = { knee, ankle, heel, toe };
        const wrist = [neck[0], 0.012], elbow = [neck[0], 0.1];
        world.push(assemble({ hip, neck, legs: { L: leg, R: leg }, wrist, elbow }));
    }
    return { world, frames: world.map(author) };
}

// 一段（tools/ec3d-export.py 輸出的一筆）
export const sequence = (exercise, label, frames, subject = 'S1', rep = 1) => ({ exercise, subject, label, rep, frames });
