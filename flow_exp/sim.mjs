// 模擬的人：3D 骨架（公尺）＋針孔鏡頭，做出網站讀得懂的錄製檔
//   座標：鏡頭在原點上方 h 公尺，往 +Z 看；畫面右邊是 +X；人的位置 (x, z)；朝向 yaw：0 面向畫面右邊、90 面對鏡頭、180 面向左邊、270 背對鏡頭
//   人的點：[往前, 往上, 往左]（公尺）
import { LANDMARKS } from './link/js/skeleton/landmarks.js';
const KEYS = LANDMARKS.map(([k]) => k);
export const BODY = { thigh: 0.43, shank: 0.42, ankleH: 0.08, torso: 0.5, upper: 0.3, fore: 0.26, sh: 0.18, hip: 0.1, foot: 0.14, heel: 0.05 };
const rad = d => d * Math.PI / 180, B = BODY;
const lerp = (a, b, u) => a + (b - a) * u;
export const ease = u => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, u)))) / 2;
export const hump = u => (1 - Math.cos(2 * Math.PI * u)) / 2;
// 兩段骨頭（長 a、b）從 p 連到 q，中間的關節往 dir（單位向量，前後／上下／左右）彎；太遠就拉直
function joint(p, q, a, b, dir) {
    const v = q.map((x, i) => x - p[i]), d = Math.max(1e-6, Math.hypot(...v)), n = v.map(x => x / d);
    if (d >= a + b) return p.map((x, i) => x + n[i] * d * a / (a + b));
    const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
    const k = dir.reduce((s, x, i) => s + x * n[i], 0), w = dir.map((x, i) => x - k * n[i]), wl = Math.hypot(...w) || 1;
    return p.map((x, i) => x + n[i] * along + w[i] / wl * out);
}
// 頭、手臂以外的身體：從左右腳踝、屁股中點、上身方向算出其他點。o：{ hip:[f,u], lean（度，往前倒）, ankles:{L:[f,u,l],R:[…]}, wrists:{L,R}, heelUp, kneeDir, footDir }
function assemble({ hip, lean, ankles, wrists, elbowDir = [-1, -0.3, 0], heelUp = 0, kneeDir = [1, 0, 0], head = 0.2, foot = null, knees = null }) {
    const up = [Math.sin(rad(lean)), Math.cos(rad(lean)), 0], fw = [Math.cos(rad(lean)), -Math.sin(rad(lean)), 0];
    const sh = hip.map((x, i) => x + up[i] * B.torso), P = {};
    const at = (p, f, u, l) => [p[0] + fw[0] * f + up[0] * u, p[1] + fw[1] * f + up[1] * u, p[2] + l];
    const hd = sh.map((x, i) => x + up[i] * head);
    P.NOSE = at(hd, 0.1, 0.02, 0);
    for (const [s, k] of [[1, 'LEFT'], [-1, 'RIGHT']]) {
        P[k + '_EYE_INNER'] = at(hd, 0.08, 0.05, s * 0.015); P[k + '_EYE'] = at(hd, 0.08, 0.05, s * 0.03); P[k + '_EYE_OUTER'] = at(hd, 0.07, 0.05, s * 0.045);
        P[k + '_EAR'] = at(hd, 0, 0.03, s * 0.075); P['MOUTH_' + k] = at(hd, 0.08, -0.03, s * 0.02);
        const S = [sh[0], sh[1], s * B.sh], H = [hip[0], hip[1], s * B.hip], A = ankles[k], W = wrists ? wrists[k] : [S[0] + 0.02, S[1] - B.upper - B.fore + 0.01, s * (B.sh + 0.05)];
        P[k + '_SHOULDER'] = S; P[k + '_HIP'] = H; P[k + '_ANKLE'] = A;
        P[k + '_KNEE'] = knees ? knees[k] : joint(H, A, B.thigh, B.shank, kneeDir);
        P[k + '_ELBOW'] = joint(S, W, B.upper, B.fore, [elbowDir[0], elbowDir[1], elbowDir[2] * s]);
        P[k + '_WRIST'] = W;
        for (const [n, dl] of [['_PINKY', 0.03], ['_INDEX', -0.01], ['_THUMB', -0.03]]) { const e = P[k + '_ELBOW'], v = W.map((x, i) => x - e[i]), L = Math.hypot(...v) || 1; P[k + n] = [W[0] + v[0] / L * 0.08, W[1] + v[1] / L * 0.08, W[2] + s * dl]; }
        const f = foot ? foot[k] : { heel: [A[0] - B.heel, A[1] - 0.05 , A[2]], toe: [A[0] + B.foot, Math.max(0.01, A[1] - 0.06 - heelUp), A[2] + s * 0.03] };
        P[k + '_HEEL'] = f.heel; P[k + '_FOOT_INDEX'] = f.toe;
    }
    return P;
}
const feet = (w = 0.13, f = 0, up = 0) => ({ LEFT: [f, B.ankleH + up, w], RIGHT: [f, B.ankleH + up, -w] });
// ---------- 姿勢 ----------
// 深蹲：knee 膝蓋真正的角度（180 站直）、lean 上身前傾（預設跟著膝蓋）、heel 腳跟離地幾公尺
export function squat({ knee = 178, lean = null, heel = 0, armF = null }) {
    const flex = 180 - knee, sl = rad(flex * 0.42), A = [0, B.ankleH + heel, 0];
    const K = [A[0] + Math.sin(sl) * B.shank, A[1] + Math.cos(sl) * B.shank], td = sl - rad(flex), H = [K[0] + Math.sin(td) * B.thigh, K[1] + Math.cos(td) * B.thigh, 0];
    const L = lean ?? flex * 0.36, sh = [H[0] + Math.sin(rad(L)) * B.torso, H[1] + Math.cos(rad(L)) * B.torso];
    const af = rad(armF ?? Math.min(88, flex * 1.1)), len = B.upper + B.fore - 0.02;
    const w = s => [sh[0] + Math.sin(af) * len, sh[1] - Math.cos(af) * len, s * (B.sh - 0.02)];
    const legs = { LEFT: [0, A[1], 0.13], RIGHT: [0, A[1], -0.13] };
    return assemble({ hip: H, lean: L, ankles: legs, wrists: { LEFT: w(1), RIGHT: w(-1) }, knees: { LEFT: [K[0], K[1], 0.15], RIGHT: [K[0], K[1], -0.15] },
        foot: Object.fromEntries([['LEFT', 1], ['RIGHT', -1]].map(([k, s]) => [k, { heel: [-B.heel, 0.03 + heel, s * 0.13], toe: [B.foot, 0.02, s * 0.16] }])) });
}
// 弓箭步：u 0（站好）～1（最低）；front 哪一腳在前；split 兩腳距離；drop 屁股往下（公尺）；past 前膝往前推
export function lunge({ u = 0, front = 'LEFT', split = 0.75, drop = 0.33, lean = 4, step = 1, shift = 0 }) {
    const back = front === 'LEFT' ? 'RIGHT' : 'LEFT', st = split * step;
    const top = B.ankleH + Math.sqrt((B.thigh + B.shank - 0.004) ** 2 - (st / 2) ** 2);
    const hip = [shift * u, lerp(top, top - drop, u), 0], s = k => (k === 'LEFT' ? 1 : -1) * 0.1;
    const an = { [front]: [st / 2, B.ankleH, s(front)], [back]: [-st / 2, B.ankleH + 0.06 * step + 0.06 * u * step, s(back)] };
    const foot = { [front]: { heel: [st / 2 - B.heel, 0.03, s(front)], toe: [st / 2 + B.foot, 0.02, s(front) * 1.2] }, [back]: { heel: [-st / 2 - 0.04, an[back][1] + 0.03 * step, s(back)], toe: [-st / 2 + 0.08, 0.02, s(back) * 1.2] } };
    return assemble({ hip, lean, ankles: an, foot });
}
// 伏地挺身：s 肩膀高度（公尺；手伸直約 0.55、到底約 0.2）、sag 髖部往下（公尺，負的是屁股翹高）、knees 跪姿
export function pushup({ bend = 0, low = 0.4, high = 0.6, sag = 0, handF = 0.04, kneel = false }) {
    const H = lerp(high, low, bend), an = 0.1, L = B.thigh + B.shank + B.torso;
    if (kneel) {
        // 膝蓋著地：膝蓋在 (0, 0.05)，肩膀離膝蓋 thigh + torso
        const L2 = B.thigh + B.torso, a = Math.asin((H - 0.05) / L2), K = [0, 0.05], hip = [Math.cos(a) * B.thigh, K[1] + Math.sin(a) * B.thigh - sag, 0], sh = [Math.cos(a) * L2, H];
        return lying(hip, sh, { LEFT: [0, 0.05, 0.1], RIGHT: [0, 0.05, -0.1] }, { LEFT: [-0.28, 0.32, 0.1], RIGHT: [-0.28, 0.32, -0.1] }, handF, high, L2);
    }
    const a = Math.asin((H - an) / L), dir = [Math.cos(a), Math.sin(a)], A = [0, an];
    const on = d => [A[0] + dir[0] * d, A[1] + dir[1] * d];
    const k = on(B.shank), h = on(B.shank + B.thigh), sh = on(L);
    const hip = [h[0], h[1] - sag, 0], kn = [k[0], k[1] - sag * 0.5];
    return lying(hip, sh, { LEFT: [kn[0], kn[1], 0.09], RIGHT: [kn[0], kn[1], -0.09] }, { LEFT: [0, an, 0.09], RIGHT: [0, an, -0.09] }, handF, high, L);
}
function lying(hip, sh, knees, ankles, handF, high, L) {
    const lean = 90 - Math.atan2(sh[1] - hip[1], sh[0] - hip[0]) * 180 / Math.PI;
    // 手撐的位置固定：手伸直時肩膀正下方再往前 handF
    const topF = Math.sqrt(Math.max(0, L * L - (high - 0.1) ** 2)), W = s => [topF + handF, 0.05, s * (B.sh + 0.06)];
    const P = assemble({ hip, lean, ankles, wrists: { LEFT: W(1), RIGHT: W(-1) }, elbowDir: [-0.75, 0.1, 0.65], knees, head: 0.2,
        foot: { LEFT: { heel: [ankles.LEFT[0] - 0.08, ankles.LEFT[1] + 0.03, 0.09], toe: [ankles.LEFT[0] + 0.03, 0.02, 0.1] }, RIGHT: { heel: [ankles.RIGHT[0] - 0.08, ankles.RIGHT[1] + 0.03, -0.09], toe: [ankles.RIGHT[0] + 0.03, 0.02, -0.1] } } });
    // 肩膀照算好的位置（assemble 用 torso 長度算，sag 時差一點點）
    return P;
}
// 棒式：手肘撐地
export function plank({ sag = 0, high = 0.3 }) {
    const P = pushup({ bend: 0, high, sag });
    for (const [k, s] of [['LEFT', 1], ['RIGHT', -1]]) {
        const S = P[k + '_SHOULDER'];
        P[k + '_ELBOW'] = [S[0], 0.03, s * B.sh]; P[k + '_WRIST'] = [S[0] + B.fore, 0.03, s * (B.sh - 0.06)];
        for (const n of ['_PINKY', '_INDEX', '_THUMB']) P[k + n] = [S[0] + B.fore + 0.07, 0.03, s * (B.sh - 0.07)];
    }
    return P;
}
// 走路：phase（弧度）；膝蓋擺盪時彎約 60°
export function walk({ phase = 0, amp = 1 }) {
    const leg = ph => { const hipA = 22 * Math.sin(ph) * amp, k = 8 + 52 * Math.max(0, Math.cos(ph)) ** 2 * amp; return { hipA, k }; };
    const L = leg(phase), R = leg(phase + Math.PI), hipU = B.ankleH + (B.thigh + B.shank) * 0.975 + 0.015 * Math.cos(2 * phase) * amp, hip = [0, hipU, 0], P = {};
    const an = {}, kn = {}, foot = {};
    for (const [k, q, s] of [['LEFT', L, 1], ['RIGHT', R, -1]]) {
        const a = rad(q.hipA), K = [Math.sin(a) * B.thigh, hipU - Math.cos(a) * B.thigh, s * 0.1], b = a - rad(q.k), A = [K[0] + Math.sin(b) * B.shank, Math.max(B.ankleH, K[1] - Math.cos(b) * B.shank), s * 0.1];
        kn[k] = K; an[k] = A; foot[k] = { heel: [A[0] - B.heel, A[1] - 0.05, A[2]], toe: [A[0] + B.foot, Math.max(0.01, A[1] - 0.06), A[2] + s * 0.03] };
    }
    const sw = 0.18 * Math.sin(phase) * amp, sh = hipU + B.torso;
    return assemble({ hip, lean: 3, ankles: an, knees: kn, foot, wrists: { LEFT: [-sw, sh - 0.54, 0.24], RIGHT: [sw, sh - 0.54, -0.24] } });
}
// 兩個姿勢中間（每個點直線走過去；骨頭會短一點，過場用）
export function blend(a, b, u) { const o = {}; for (const k of KEYS) o[k] = a[k].map((x, i) => lerp(x, b[k][i], u)); return o; }
// 蹲下手撐地（站 → 伏地挺身的中間）：屁股在腳跟上方，手在前面地上
export function crouch() {
    return assemble({ hip: [-0.15, 0.35, 0], lean: 65, ankles: feet(0.1, 0, 0.03), wrists: { LEFT: [0.62, 0.05, 0.2], RIGHT: [0.62, 0.05, -0.2] } });
}
// ---------- 鏡頭 ----------
// cam：{ h 高度, pitch 往上仰幾度, F 焦距（畫面高度的倍數）, w, hpx 畫面大小, roll 手機歪幾度 }
export const PHONES = { 地上: { h: 0.2, pitch: 12 }, 椅子上: { h: 0.5, pitch: 5 }, 桌上: { h: 1, pitch: 0 }, 櫃子上: { h: 1.5, pitch: -12 } };
export function project([X, Y, Z], cam) {
    const a = rad(cam.pitch || 0), dy = Y - cam.h, c = Z * Math.cos(a) + dy * Math.sin(a), u = dy * Math.cos(a) - Z * Math.sin(a), F = cam.F ?? 0.8;
    if (c < 0.05) return null;
    let x = F * X / c * cam.hpx, y = F * u / c * cam.hpx;
    if (cam.roll) { const r = rad(cam.roll); [x, y] = [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; }
    return { x: 0.5 + x / cam.w, y: 0.5 - y / cam.hpx, c };
}
// 一格：姿勢 P、位置 { x, z }、朝向 yaw → 33 點（x、y、z、可信度）
export function shoot(P, place, cam, rnd, { noise = 1.2, far = 0.8 } = {}, state) {
    const f = [Math.cos(rad(place.yaw)), -Math.sin(rad(place.yaw))], l = [-f[1], f[0]];
    const pts = KEYS.map(k => { const [pf, pu, pl] = P[k]; return [place.x + f[0] * pf + l[0] * pl, pu, place.z + f[1] * pf + l[1] * pl]; });
    const mid = pts[23][2] / 2 + pts[24][2] / 2;
    return pts.map((p, i) => {
        const q = project(p, cam);
        // 雜訊：慢慢飄＋每格跳一點（像真的 AI）
        state.n[i] = state.n[i].map(v => v * 0.8 + rnd() * noise * 0.6);
        if (!q) return [0.5, 1.6, 0, 0.02];
        const x = q.x + state.n[i][0] / cam.w, y = q.y + state.n[i][1] / cam.hpx, inside = x > 0 && x < 1 && y > 0 && y < 1;
        // 側面時遠的那一側被身體擋住：可信度低一點
        const side = KEYS[i].startsWith('LEFT') ? 1 : KEYS[i].startsWith('RIGHT') ? -1 : 0, behind = side && (l[1] * side) > 0.5;
        const v = !inside ? 0.12 : behind ? far + rnd() * 0.05 : 0.97 + rnd() * 0.01;
        return [x, y, (p[2] - mid) / Math.max(0.3, q.c) * 0.8, Math.max(0, Math.min(0.999, v))];
    });
}
// script：[[秒, u => ({ P, x, z, yaw })], …]
export function record(script, cam, { fps = 30, seed = 7, noise = 1.2, far = 0.8, workout } = {}) {
    let s = seed;
    const uni = () => (s = (s * 16807) % 2147483647) / 2147483647, rnd = () => Math.sqrt(-2 * Math.log(uni() + 1e-12)) * Math.cos(2 * Math.PI * uni());
    const c = { w: 480, hpx: 640, F: 0.8, ...cam }, frames = [], marks = [], state = { n: KEYS.map(() => [0, 0]) };
    let t0 = 0, i = 0, k = 0;
    const total = script.reduce((a, [sec]) => a + sec, 0);
    for (; k / fps < total; k++) {
        const t = k / fps;
        while (i < script.length - 1 && t >= t0 + script[i][0]) { t0 += script[i][0]; i++; }
        const now = script[i][1]((t - t0) / script[i][0]);
        frames.push({ t: Math.round(t * 1000), landmarks: shoot(now.P, now, c, rnd, { noise, far }, state), world: null });
        marks.push({ t, seg: i, truth: now.truth });
    }
    return { rec: { format: 'ai-sport-pose', version: 1, meta: { model: 'synthetic', workout, videoWidth: c.w, videoHeight: c.hpx }, landmarkNames: KEYS, fields: { landmarks: ['x', 'y', 'z', 'visibility'] }, frames }, marks, w: c.w, h: c.hpx };
}
