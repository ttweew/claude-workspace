// 模擬的人（12/23）：3D 骨架（公尺）＋針孔鏡頭，照真的用法走一遍：在手機旁邊按「開始」→ 走到定位 → 做 → 走回來按「結束」
//   為什麼要有：公開資料的人都是站好才開始錄，看不出「走過去」「手機放得低」「站得遠」的問題；
//     12/22、12/23 靠它找到的問題寫在 docs/phone-placement.md
//   座標：鏡頭在原點上方 h 公尺，往 +Z 看；畫面右邊是 +X。人的位置 { x, z }；yaw 是朝向：0 面向畫面右邊、90 面對鏡頭、180 面向左邊、270 背對
//   人的點：[往前, 往上, 往左]（公尺），人的原點在兩腳中間（趴著時在腳尖）
// 捷徑：骨頭長度只有一種身高（約 170 公分）；雜訊照真的 AI 慢慢飄＋每格跳一點，但沒有「看錯」（點跳到別的地方）
import { LANDMARKS } from '/home/user/claude-workspace/js/skeleton/landmarks.js';

const KEYS = LANDMARKS.map(([key]) => key), SIDES = [['LEFT', 1], ['RIGHT', -1]];
export const BONE = { thigh: 0.43, shank: 0.42, ankle: 0.08, torso: 0.5, upper: 0.3, fore: 0.26, shoulder: 0.18, hip: 0.1 };
const rad = d => d * Math.PI / 180, lerp = (a, b, u) => a + (b - a) * u;
export const ease = u => (1 - Math.cos(Math.PI * u)) / 2;        // 0 → 1，頭尾慢
export const hump = u => (1 - Math.cos(2 * Math.PI * u)) / 2;    // 0 → 1 → 0

// 兩段骨頭（長 a、b）從 p 連到 q，中間的關節往 dir 那邊彎；太遠就拉直
export function joint(p, q, a, b, dir) {
    const v = q.map((x, i) => x - p[i]), d = Math.max(1e-6, Math.hypot(...v)), n = v.map(x => x / d);
    if (d >= a + b) return p.map((x, i) => x + n[i] * d * a / (a + b));
    const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
    const k = dir.reduce((s, x, i) => s + x * n[i], 0), w = dir.map((x, i) => x - k * n[i]), len = Math.hypot(...w) || 1;
    return p.map((x, i) => x + n[i] * along + w[i] / len * out);
}

// 屁股、上身前傾幾度、左右腳踝 → 33 個點。wrists 沒給就是手垂著；knees 沒給就用腳踝和屁股算
export function body({ hip, lean, ankles, wrists, knees, feet, elbow = [-1, -0.3, 0] }) {
    const up = [Math.sin(rad(lean)), Math.cos(rad(lean)), 0], fwd = [up[1], -up[0], 0], out = {};
    const at = (p, f, u, l) => [p[0] + fwd[0] * f + up[0] * u, p[1] + fwd[1] * f + up[1] * u, p[2] + l];
    const neck = hip.map((x, i) => x + up[i] * BONE.torso), head = neck.map((x, i) => x + up[i] * 0.2);
    out.NOSE = at(head, 0.1, 0.02, 0);
    for (const [k, s] of SIDES) {
        for (const [name, f, u, l] of [['_EYE_INNER', 0.08, 0.05, 0.015], ['_EYE', 0.08, 0.05, 0.03], ['_EYE_OUTER', 0.07, 0.05, 0.045], ['_EAR', 0, 0.03, 0.075]]) out[k + name] = at(head, f, u, s * l);
        out['MOUTH_' + k] = at(head, 0.08, -0.03, s * 0.02);
        const shoulder = [neck[0], neck[1], s * BONE.shoulder], h = [hip[0], hip[1], s * BONE.hip], ankle = ankles[k];
        const wrist = wrists ? wrists[k] : [neck[0] + 0.02, neck[1] - 0.55, s * (BONE.shoulder + 0.05)];
        const bend = joint(shoulder, wrist, BONE.upper, BONE.fore, [elbow[0], elbow[1], elbow[2] * s]);
        const v = wrist.map((x, i) => x - bend[i]), len = Math.hypot(...v) || 1;
        Object.assign(out, { [k + '_SHOULDER']: shoulder, [k + '_HIP']: h, [k + '_ANKLE']: ankle, [k + '_WRIST']: wrist, [k + '_ELBOW']: bend,
            [k + '_KNEE']: knees ? knees[k] : joint(h, ankle, BONE.thigh, BONE.shank, [1, 0, 0]) });
        for (const [name, l] of [['_PINKY', 0.03], ['_INDEX', -0.01], ['_THUMB', -0.03]]) out[k + name] = [wrist[0] + v[0] / len * 0.08, wrist[1] + v[1] / len * 0.08, wrist[2] + s * l];
        const foot = feet ? feet[k] : [[ankle[0] - 0.05, ankle[1] - 0.05, ankle[2]], [ankle[0] + 0.14, Math.max(0.01, ankle[1] - 0.06), ankle[2] + s * 0.03]];
        [out[k + '_HEEL'], out[k + '_FOOT_INDEX']] = foot;
    }
    return out;
}
export const both = f => Object.fromEntries(SIDES.map(([k, s]) => [k, f(s, k)]));

// ---------- 姿勢 ----------
// 深蹲：knee 膝蓋真正的角度；lean 上身前傾；heel 腳跟離地幾公尺；cave 兩個膝蓋各往內幾公尺（12/24，站著時兩膝比兩腳寬 4 公分）。
//   小腿、上身前傾照真人的比例（js/data/synth.js）
//   故意內夾（session 的 mistake 'cave'）是 8 公分，兩膝剩兩腳的 0.54 倍寬；REHAB26 真人故意做的是 0.43～0.69 倍（12/27）
// 手放在哪裡（12/27）：[離髖部（叉腰）或脖子往前、往上、往左幾公尺]、手肘往哪邊彎；沒寫的是垂著
const HANDS = { 叉腰: { from: 'hip', wrist: [0.06, 0.06, 0.17], elbow: [-0.3, 0, 1] }, 抱胸: { from: 'neck', wrist: [0.2, -0.18, 0.06], elbow: [0.1, -1, 0.5] }, 往前: { from: 'neck', wrist: [0.5, -0.06, 0.16], elbow: [0, -1, 0.2] } };
function armsAt(hands, hip, lean) {
    const at = HANDS[hands];
    if (!at) return {};
    const base = at.from === 'hip' ? hip : [hip[0] + Math.sin(rad(lean)) * BONE.torso, hip[1] + Math.cos(rad(lean)) * BONE.torso];
    return { wrists: both(s => [base[0] + at.wrist[0], base[1] + at.wrist[1], s * at.wrist[2]]), elbow: at.elbow };
}
// hands 沒給：越蹲手越往前伸（以前的樣子）；stance 每隻腳離中間幾公尺（12/27：站窄、手垂著的人，只看過這種樣子的 AI 認不出來）
export function squat({ knee = 176, lean = null, heel = 0, cave = 0, hands = null, stance = 0.13 } = {}) {
    const flex = 180 - knee, shank = rad(flex * 0.26), a = BONE.ankle + heel;
    const k = [Math.sin(shank) * BONE.shank, a + Math.cos(shank) * BONE.shank], th = shank - rad(flex);
    const hip = [k[0] + Math.sin(th) * BONE.thigh, k[1] + Math.cos(th) * BONE.thigh, 0], tilt = lean ?? Math.min(40, flex * 0.36);
    const neck = [hip[0] + Math.sin(rad(tilt)) * BONE.torso, hip[1] + Math.cos(rad(tilt)) * BONE.torso], arm = rad(Math.min(88, flex * 1.1));
    return body({ hip, lean: tilt, ankles: both(s => [0, a, s * stance]), knees: both(s => [k[0], k[1], s * (stance + 0.02 - cave)]),
        ...(hands ? armsAt(hands, hip, tilt) : { wrists: both(s => [neck[0] + Math.sin(arm) * 0.54, neck[1] - Math.cos(arm) * 0.54, s * 0.16]) }),
        feet: both(s => [[-0.05, 0.03 + heel, s * stance], [0.14, 0.02, s * (stance + 0.03)]]) });
}
// 弓箭步：u 0（站好）～1（最低）；split 兩腳前後距離；lean 上身前傾；push 前膝多往前推；hands 手放哪裡（HANDS，沒寫是垂著）
export function lunge({ u = 0, front = 'LEFT', split = 0.75, drop = 0.33, lean = 4, step = 1, push = 0, hands = null } = {}) {
    const half = split * step / 2, top = BONE.ankle + Math.sqrt((BONE.thigh + BONE.shank - 0.004) ** 2 - half ** 2), lift = 0.06 * step * (1 + u);
    const isFront = k => k === front, hip = [push * u, top - drop * u, 0];
    return body({ hip, lean, ...armsAt(hands, hip, lean),
        ankles: both((s, k) => (isFront(k) ? [half, BONE.ankle, s * 0.1] : [-half, BONE.ankle + lift, s * 0.1])),
        feet: both((s, k) => (isFront(k) ? [[half - 0.05, 0.03, s * 0.1], [half + 0.14, 0.02, s * 0.12]] : [[-half - 0.04, BONE.ankle + lift + 0.03 * step, s * 0.1], [-half + 0.08, 0.02, s * 0.12]])) });
}
// 站著把一隻腳抬起來（12/27）：抬腿、拉大腿前側、踏步。不是網站的四個動作，AI 要當作休息
//   u 0（站好）～1（最高）；way 往前、往旁、往後抬直的腿（high 幾度），拉（腳往後拉到屁股），踏（膝蓋抬到前面）
export function raise({ u = 0, side = 'LEFT', way = '旁', high = 45 } = {}) {
    const top = BONE.ankle + BONE.thigh + BONE.shank - 0.004, long = BONE.thigh + BONE.shank - 0.004, a = rad(high) * u, on = (x, y, out, s) => [x, y, s * (0.1 + out)];
    const straight = (dx, out) => s => on(dx * Math.sin(a) * long, top - Math.cos(a) * long, out * Math.sin(a) * long, s);
    const ankle = {
        前: straight(1, 0), 後: straight(-1, 0), 旁: straight(0, 1),
        拉: s => on(-Math.sin(rad(150 * u)) * BONE.shank, top - BONE.thigh - Math.cos(rad(150 * u)) * BONE.shank, 0, s),
        踏: s => on(Math.sin(a) * BONE.thigh, top - Math.cos(a) * BONE.thigh - BONE.shank, 0, s)
    }[way];
    return body({ hip: [0, top, 0], lean: way === '後' ? high * u / 4 : 0, ankles: both((s, k) => (k === side ? ankle(s) : [0, BONE.ankle, s * 0.1])) });
}
// 跪著（12/27）：front 沒給是兩膝著地、上身立著；給了就是單膝跪地，那隻腳踩在前面。從地上站起來一定會經過，看起來和弓箭步最低的時候一樣
//   hand：手撐在前面那隻膝蓋上
export function kneel({ front = null, lean = 5, hand = false } = {}) {
    const h = 0.06 + BONE.thigh - 0.01, isFront = k => k === front, hip = [0, h, 0];
    return body({ hip, lean, ...(hand && front ? { wrists: both((s, k) => (isFront(k) ? [0.36, BONE.ankle + BONE.shank + 0.08, s * 0.12] : [Math.sin(rad(lean)) * BONE.torso, h + Math.cos(rad(lean)) * BONE.torso - 0.54, s * 0.22])) } : {}),
        knees: both((s, k) => (isFront(k) ? [BONE.thigh - 0.02, BONE.ankle + BONE.shank, s * 0.1] : [0.04, 0.06, s * 0.1])), ankles: both((s, k) => (isFront(k) ? [BONE.thigh - 0.04, BONE.ankle, s * 0.1] : [0.04 - BONE.shank, 0.12, s * 0.1])),
        feet: both((s, k) => (isFront(k) ? [[BONE.thigh - 0.09, 0.03, s * 0.1], [BONE.thigh + 0.1, 0.02, s * 0.12]] : [[-BONE.shank, 0.17, s * 0.1], [0.02 - BONE.shank, 0.02, s * 0.12]])) });
}
// 伏地挺身：bend 0（撐直）～1（最低）；sag 屁股往下幾公尺（負的是翹高）
// desk：手撐的東西離地幾公尺（椅子 0.45、桌子 0.72）：以腳踝為軸整個人斜著，最低時胸口在手的上面，撐直時手臂伸直
export function pushup({ bend = 0, sag = 0, high = 0.6, low = 0.4, desk = 0 } = {}) {
    const len = BONE.shank + BONE.thigh + BONE.torso, flat = h => Math.asin((h - 0.1) / len), at = (a, d = len) => [Math.cos(a) * d, 0.1 + Math.sin(a) * d];
    const hand = desk ? [at(flat(low + desk))[0], desk + 0.05] : [at(flat(high))[0] + 0.04, 0.05];
    let a = flat(lerp(high, low, bend));
    if (desk) {
        let [bottom, top] = [flat(low + desk), Math.PI / 2];      // 撐直的角度：肩膀離手剛好是手臂的長度（二分法）
        for (let i = 0; i < 40; i++) { const m = (bottom + top) / 2, q = at(m); if (Math.hypot(q[0] - hand[0], q[1] - hand[1]) < BONE.upper + BONE.fore) bottom = m; else top = m; }
        a = lerp(top, flat(low + desk), bend);
    }
    const knee = at(a, BONE.shank), hip = at(a, BONE.shank + BONE.thigh), neck = at(a);
    return body({ hip: [hip[0], hip[1] - sag, 0], lean: 90 - Math.atan2(neck[1] - hip[1] + sag, neck[0] - hip[0]) * 180 / Math.PI,
        ankles: both(s => [0, 0.1, s * 0.09]), knees: both(s => [knee[0], knee[1] - sag / 2, s * 0.09]), wrists: both(s => [hand[0], hand[1], s * 0.24]), elbow: [-0.75, 0.1, 0.65],
        feet: both(s => [[-0.08, 0.13, s * 0.09], [0.03, 0.02, s * 0.1]]) });
}
// 棒式：手肘撐地
export function plank({ sag = 0 } = {}) {
    const out = pushup({ high: 0.3, sag });
    for (const [k, s] of SIDES) {
        const x = out[k + '_SHOULDER'][0];
        out[k + '_ELBOW'] = [x, 0.03, s * BONE.shoulder];
        out[k + '_WRIST'] = [x + BONE.fore, 0.03, s * 0.12];
        for (const name of ['_PINKY', '_INDEX', '_THUMB']) out[k + name] = [x + BONE.fore + 0.07, 0.03, s * 0.11];
    }
    return out;
}
// 兩隻手臂放在哪裡：手肘在肩膀前面 f 公尺、離地 u、左右 l；手腕一樣（趴平、棒式用）
const arms = (pose, elbow, wrist) => {
    for (const [k, s] of SIDES) {
        const x = pose[k + '_SHOULDER'][0];
        pose[k + '_ELBOW'] = [x + elbow[0], elbow[1], s * elbow[2]];
        pose[k + '_WRIST'] = [x + wrist[0], wrist[1], s * wrist[2]];
        for (const name of ['_PINKY', '_INDEX', '_THUMB']) pose[k + name] = [x + wrist[0] + 0.06, wrist[1], s * wrist[2]];
    }
    return pose;
};
// 趴平在地上休息（12/23）：手放在頭旁邊、往前伸、放在身體旁邊
export const FLAT_ARMS = { 頭旁: [[0.08, 0.05, 0.36], [0.3, 0.03, 0.22]], 往前: [[0.26, 0.06, 0.22], [0.5, 0.03, 0.2]], 身旁: [[-0.28, 0.06, 0.26], [-0.5, 0.03, 0.28]] };
export const flat = (where = '頭旁') => arms(pushup({ high: 0.16 }), ...FLAT_ARMS[where]);
// 跪姿棒式：膝蓋著地，肩、髖、膝一直線；shin 小腿翹起幾度；sag 屁股往下幾公尺
export function kneelPlank({ shin = 60, sag = 0 } = {}) {
    const out = plank(), neck = out.LEFT_SHOULDER, len = BONE.torso + BONE.thigh, low = 0.06;
    const x = neck[0] - Math.sqrt(len ** 2 - (neck[1] - low) ** 2), at = BONE.thigh / len, a = rad(shin);
    for (const [k, s] of SIDES) {
        out[k + '_KNEE'] = [x, low, s * 0.1];
        out[k + '_HIP'] = [lerp(x, neck[0], at), lerp(low, neck[1], at) - sag, s * BONE.hip];
        const ankle = out[k + '_ANKLE'] = [x - Math.cos(a) * BONE.shank, low + Math.sin(a) * BONE.shank, s * 0.1];
        out[k + '_HEEL'] = [ankle[0] - 0.03, ankle[1] + 0.05, s * 0.1];
        out[k + '_FOOT_INDEX'] = [ankle[0] - 0.12, ankle[1] - 0.02, s * 0.1];
    }
    return out;
}
// 坐在矮凳上往前彎、手碰到腳邊（MM-Fit w15 組間這樣休息）
export const sitBent = () => body({ hip: [0, 0.42, 0], lean: 75, ankles: both(s => [0.42, 0.11, s * 0.14]), knees: both(s => [0.4, 0.5, s * 0.16]), wrists: both(s => [0.5, 0.1, s * 0.2]) });
// 走路：phase 是步伐（弧度），擺盪的那隻腳膝蓋彎約 60°
export function walk(phase, amp = 1) {
    const h = BONE.ankle + (BONE.thigh + BONE.shank) * 0.975, knees = {}, ankles = {};
    for (const [k, s] of SIDES) {
        const ph = phase + (s < 0 ? Math.PI : 0), a = rad(22 * Math.sin(ph) * amp), b = a - rad(8 + 52 * Math.max(0, Math.cos(ph)) ** 2 * amp);
        knees[k] = [Math.sin(a) * BONE.thigh, h - Math.cos(a) * BONE.thigh, s * 0.1];
        ankles[k] = [knees[k][0] + Math.sin(b) * BONE.shank, Math.max(BONE.ankle, knees[k][1] - Math.cos(b) * BONE.shank), s * 0.1];
    }
    const swing = 0.18 * Math.sin(phase) * amp;
    return body({ hip: [0, h, 0], lean: 3, ankles, knees, wrists: both(s => [-s * swing, h + BONE.torso - 0.54, s * 0.24]) });
}
// 趴著的動作：身體中間離手機 d 公尺、方向 yaw（腳往後移半個身體）
export const lyingAt = (d, yaw = 0) => ({ x: -Math.cos(rad(yaw)) * 0.65, z: d + Math.sin(rad(yaw)) * 0.65, yaw });
// 蹲下手撐地（站著和趴著中間）
export const crouch = () => body({ hip: [-0.15, 0.35, 0], lean: 65, ankles: both(s => [0, 0.11, s * 0.1]), wrists: both(s => [0.62, 0.05, s * 0.2]) });
export const between = (a, b, u) => Object.fromEntries(KEYS.map(k => [k, a[k].map((x, i) => lerp(x, b[k][i], u))]));

// ---------- 鏡頭 ----------
// 手機放在哪裡：h 鏡頭高度（公尺）、pitch 往上仰幾度（放低要往上仰才拍得到頭，放高要往下）、roll 左右歪幾度（12/24；畫面裡的人往右倒是正的，和 js/platform/tilt.js 一樣）
export const PHONES = { 地上: { h: 0.2, pitch: 12 }, 椅子上: { h: 0.5, pitch: 5 }, 桌上: { h: 1, pitch: 0 }, 櫃子上: { h: 1.5, pitch: -12 } };
export const FRAME = { w: 480, h: 640 };      // 手機直拿
const FOCAL = 0.8;                            // 焦距是畫面長邊的 0.8 倍：長邊看得到約 64°
export const WIDE = { w: 1280, h: 720 };      // 手機橫放（雙人對戰）

// 一格：姿勢＋位置 → 33 點 [x, y, z, 可信度]。畫面外的可信度很低；側面時身體擋住的那一側低一點
export function shoot(pose, { x, z, yaw }, phone, { noise = 1.2, rnd = () => 0, drift = null, frame = FRAME } = {}) {
    const focal = FOCAL * Math.max(frame.w, frame.h);
    const f = [Math.cos(rad(yaw)), -Math.sin(rad(yaw))], l = [-f[1], f[0]], a = rad(phone.pitch);
    return KEYS.map((key, i) => {
        const [pf, pu, pl] = pose[key], X = x + f[0] * pf + l[0] * pl, Y = pu - phone.h, Z = z + f[1] * pf + l[1] * pl;
        const depth = Z * Math.cos(a) + Y * Math.sin(a), up = Y * Math.cos(a) - Z * Math.sin(a);
        if (depth < 0.05) return [0.5, 1.6, 0, 0.02];
        if (drift) drift[i] = drift[i].map(v => v * 0.8 + rnd() * noise * 0.6);
        const sx = focal * X / depth, sy = focal * up / depth, r = rad(phone.roll || 0);
        const px = 0.5 + (sx * Math.cos(r) + sy * Math.sin(r) + (drift ? drift[i][0] : 0)) / frame.w, py = 0.5 - (sy * Math.cos(r) - sx * Math.sin(r) + (drift ? drift[i][1] : 0)) / frame.h;
        const side = key.startsWith('LEFT') ? 1 : key.startsWith('RIGHT') ? -1 : 0, inside = px > 0 && px < 1 && py > 0 && py < 1;
        return [px, py, 0, !inside ? 0.12 : l[1] * side > 0.5 ? 0.8 : 0.97];
    });
}
// script：[[秒, u（0～1）=> ({ pose, x, z, yaw })], …] → 網站的錄製檔（重播分析讀的樣子）
// frame：畫面多大（手機直拿；橫放是 WIDE）
export function film(script, phone, { fps = 30, seed = 7, workout, frame = FRAME } = {}) {
    let s = seed, start = 0, i = 0;
    const uni = () => (s = (s * 16807) % 2147483647) / 2147483647, rnd = () => Math.sqrt(-2 * Math.log(uni() + 1e-12)) * Math.cos(2 * Math.PI * uni());
    const drift = KEYS.map(() => [0, 0]), frames = [], total = script.reduce((a, [sec]) => a + sec, 0);
    for (let k = 0; k / fps < total; k++) {
        while (i < script.length - 1 && k / fps >= start + script[i][0]) start += script[i++][0];
        const now = script[i][1]((k / fps - start) / script[i][0]);
        frames.push({ t: Math.round(k * 1000 / fps), landmarks: shoot(now.pose, now, phone, { rnd, drift, frame }), world: null });
    }
    return { format: 'ai-sport-pose', version: 1, meta: { model: 'synthetic', workout, videoWidth: frame.w, videoHeight: frame.h }, landmarkNames: KEYS, frames };
}

// ---------- 真的用法 ----------
const TAP = 0.5;                              // 按開始時人離手機幾公尺
const vary = i => Math.sin(i * 2.4 + 1);      // 真人不會每一下都一樣（可重現）
const heading = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x) * 180 / Math.PI;
const go = (a, b) => { const sec = Math.hypot(b.x - a.x, b.z - a.z) / 1.1; return [sec, u => ({ pose: walk(u * sec * 6), x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), yaw: heading(a, b) })]; };
const turn = (p, from, to) => { const d = ((to - from + 540) % 360) - 180; return [0.8, u => ({ pose: walk(u * 6, 0.4), ...p, yaw: from + d * u })]; };

// 每個動作的一下（棒式是一次，sec 秒）；mistake：故意做錯哪一種（網站的錯誤代號）
const REPS = {
    squat: (i, mistake) => u => {
        // 蹲到大腿和地面平行（膝蓋約 58°，大腿差 1° 上下），網站才算到位
        const h = hump(u), deep = 58 + 5 * vary(i), knee = lerp(172 + 4 * vary(i + 5), deep, h);
        return squat({ knee, lean: mistake === 'lean' ? (180 - deep) * h * 0.58 : null, heel: mistake === 'heel' ? 0.08 * h : 0, cave: mistake === 'cave' ? 0.08 * h : 0 });
    },
    lunge: (i, mistake) => u => {
        const h = hump(u);
        return lunge({ u: h, step: h, front: i % 2 ? 'LEFT' : 'RIGHT', drop: 0.3 + 0.03 * vary(i), lean: mistake === 'lean' ? 45 * h : 4, ...(mistake === 'knee' ? { push: 0.2, split: 0.5 } : {}) });
    },
    pushup: (i, mistake) => u => pushup({ bend: hump(u) * (1 + 0.1 * vary(i)), sag: SAG[mistake] || 0 }),
    plank: (i, mistake) => u => plank({ sag: (SAG[mistake] || 0) + 0.004 * Math.sin(u * 40) })
};
const SAG = { sag: 0.13, pike: -0.2 };
const SECONDS = { squat: 2.6, lunge: 2.8, pushup: 2, plank: 12 };

// 整段：d 離手機幾公尺、yaw 拍攝方向、n 幾下、settle 站好以後多久開始做、hold 做到最低時停幾秒、
//   bent 趴著的動作，趴下去準備、做完起身時手腳撐著、屁股翹高幾秒（MM-Fit 真人一半超過 1.2 秒，最長 2.5 秒）
export function session(workout, { d = 2.5, yaw = 0, n = 5, mistake = null, settle = 1.2, hold = 0, bent = 0 } = {}) {
    // 趴著的人身體中間在畫面中間：腳往後移半個身體
    const lying = workout === 'pushup' || workout === 'plank', back = lying ? 0.65 : 0;
    const place = { x: -Math.cos(rad(yaw)) * back, z: d + Math.sin(rad(yaw)) * back }, near = { x: 0, z: TAP }, there = { ...place, yaw };
    const stand = () => ({ pose: squat(), ...there }), away = heading(near, place), home = away + 180;
    const s = [[1.5, () => ({ pose: squat(), ...near, yaw: 90 })], turn(near, 90, away), go(near, place), turn(place, away, yaw), [settle, stand]];
    const top = workout === 'plank' ? plank({ sag: SAG[mistake] || 0 }) : pushup({ sag: SAG[mistake] || 0 });
    const move = (a, b) => [0.8, u => ({ pose: between(a, b, ease(u)), ...there })];
    const high = workout === 'plank' ? plank({ sag: -0.35 }) : pushup({ sag: -0.35 }), stay = [bent, () => ({ pose: high, ...there })];
    if (lying) s.push(move(squat(), crouch()), ...(bent ? [move(crouch(), high), stay, move(high, top)] : [move(crouch(), top)]), [0.8, () => ({ pose: top, ...there })]);
    for (let i = 0; i < n; i++) {
        const rep = REPS[workout](i, mistake), sec = SECONDS[workout], all = sec + hold;
        const at = u => (u * all <= sec / 2 ? u * all / sec : Math.max(0.5, (u * all - hold) / sec));     // 前一半往下、停 hold 秒、後一半回來
        s.push([all, u => ({ pose: rep(at(u)), ...there })], [0.25, lying ? () => ({ pose: top, ...there }) : stand]);
    }
    if (lying) s.push(...(bent ? [move(top, high), stay, move(high, crouch())] : [move(top, crouch())]), move(crouch(), squat()));
    return [...s, [1, stand], turn(place, yaw, home), go(place, near), [1, () => ({ pose: squat(), ...near, yaw: 90 })]];
}
