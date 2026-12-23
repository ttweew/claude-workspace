// 3D 動作實驗室（12/1，js/analysis/motion3d.js）：用合成示範資料（js/data/synth.js，知道真正的 3D 位置）檢查
//   人面向哪裡、四個視角轉過去對不對、地板和範圍、軌跡移動多少公分、哪個方向是 AI 猜的深度、外面來的值
// 合成深蹲：拍攝角度 yaw（0 正側面、面向畫面右邊；90 正面），人的前面在 3D 座標是 (cos yaw, 0, -sin yaw)
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDemoRecording } from '../js/data/synth.js';
import { parseRecording, analyzeRecording } from '../js/data/replay-core.js';
import { WorldStabilizer } from '../js/skeleton/world.js';
import {
    POINTS, pointsAt, anchorOf, footFrame, bodyAxes, presetView, rotate, VIEW_IDS, isView, clampPitch, MIN_PITCH, MAX_PITCH,
    sceneOf, trackPoints, travelOf, travelLine, trackRange, repAt, TRACK_IDS, isTrack, trackFor, headOf, WINDOW_S, smoothWorld, SMOOTH_S, SCENE_FRAMES,
    isLying, levelFloor, MAX_TILT
} from '../js/analysis/motion3d.js';
import { P } from '../js/skeleton/landmarks.js';
import { plank, pushup } from './person.mjs';

const deg = r => r * 180 / Math.PI;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' ' + a + ' ≈ ' + b + ' ± ' + tol);
const cache = new Map();
async function demo(yaw, extra = {}) {
    const key = yaw + JSON.stringify(extra);
    if (!cache.has(key)) {
        const rec = makeDemoRecording({ yaw, ...extra });
        cache.set(key, await analyzeRecording(parseRecording(JSON.stringify(rec)), 640, 480, { workout: 'squat' }));
    }
    return cache.get(key);
}

test('重算時存下每一格處理過的 3D 座標（和 3D 檢查用的同一份）；沒有 3D 座標的檔案是空的', async () => {
    const r = await demo(8);
    assert.equal(r.hasWorld, true);
    assert.equal(r.world.length, r.n * POINTS * 3);
    // 和自己用 WorldStabilizer 一格一格處理的一樣（存成 Float32，比較時也換成 Float32）
    const parsed = parseRecording(JSON.stringify(makeDemoRecording({ yaw: 8 })));
    const stabilizer = new WorldStabilizer();
    let checked = 0;
    parsed.frames.forEach((f, i) => {
        const stable = f.raw && f.world ? stabilizer.process(f.world, f.t) : null;
        if (!stable || i % 37) return;
        const p = pointsAt(r.world, i);
        stable.forEach((q, j) => assert.deepEqual(p[j], [Math.fround(q.x), Math.fround(q.y), Math.fround(q.z)]));
        checked++;
    });
    assert.ok(checked > 5);
    // 沒有 3D 座標（YOLO、舊檔案）：不多佔記憶體
    const rec = makeDemoRecording({ yaw: 8 });
    rec.frames.forEach(f => { f.world = null; });
    const none = await analyzeRecording(parseRecording(JSON.stringify(rec)), 640, 480, { workout: 'squat' });
    assert.equal(none.hasWorld, false);
    assert.equal(none.world.length, 0);
    assert.equal(sceneOf(none.world, none.n), null);
});

test('人面向哪裡：側面（8°）、正面（85°）、斜的（45°）、面向左邊（172°）都在 4° 以內', async () => {
    for (const yaw of [8, 85, 45, 172]) {
        const r = await demo(yaw);
        const axes = bodyAxes(r.world, r.n);
        // 前面 = (cos yaw, 0, -sin yaw)：在地面上的角度是 -yaw
        const angle = deg(Math.atan2(axes.forward[2], axes.forward[0]));
        near(((angle + yaw + 540) % 360) - 180, 0, 4, 'yaw ' + yaw);
        assert.deepEqual(axes.up, [0, -1, 0]);
        // 前、左、上互相垂直、長度 1
        near(Math.hypot(...axes.forward), 1, 1e-9);
        near(axes.forward[0] * axes.left[0] + axes.forward[2] * axes.left[2], 0, 1e-9);
    }
});

test('四個視角：正面（前面朝你）、側面（面向畫面右邊）、上面（從頭頂看）、斜前方、鏡頭（不轉）', async () => {
    for (const yaw of [8, 85]) {
        const axes = bodyAxes((await demo(yaw)).world, (await demo(yaw)).n);
        const F = axes.forward, U = [0, -1, 0];
        // rotate 回傳 [左右, 上下（往下為正）, 前後（越大越遠）]
        const front = rotate(F, presetView('front', axes));
        near(front[0], 0, 1e-9, 'front x');
        assert.ok(front[2] < -0.95, '正面：人的前面朝向你 ' + front);
        const side = rotate(F, presetView('side', axes));
        assert.ok(side[0] > 0.95, '側面：面向畫面右邊 ' + side);
        const top = rotate(U, presetView('top', axes));
        near(top[2], -1, 1e-9, '上面：頭頂朝向你');
        assert.ok(rotate(F, presetView('top', axes))[1] > 0.99, '上面：人的前面朝畫面下方');
        const angle = rotate(F, presetView('angle', axes));
        assert.ok(angle[0] > 0.5 && angle[2] < -0.5, '斜前方：面向右前方 ' + angle);
        assert.deepEqual(rotate([0.1, 0.2, 0.3], presetView('camera', axes)), [0.1, 0.2, 0.3]);
    }
    // 外面來的視角名稱（選單、網址）：不在清單裡就當鏡頭；沒有方向資料也當鏡頭
    assert.equal(isView('constructor'), false);
    assert.deepEqual(presetView('constructor', { forward: [1, 0, 0] }), { yaw: 0, pitch: 0 });
    assert.deepEqual(presetView('front', null), { yaw: 0, pitch: 0 });
    assert.deepEqual(VIEW_IDS, ['angle', 'front', 'side', 'top', 'camera']);
    assert.equal(clampPitch(5), MAX_PITCH);
    assert.equal(clampPitch(-5), MIN_PITCH);
});

test('場景：以腳為原點，地板在腳底、範圍包住整個人', async () => {
    const r = await demo(8);
    const scene = sceneOf(r.world, r.n);
    assert.ok(scene.frames > r.n * 0.9);
    // 很長的檔案：最多看 SCENE_FRAMES 格，結果差不多
    const long = new Float32Array(r.world.length * 8);
    for (let k = 0; k < 8; k++) long.set(r.world, k * r.world.length);
    const longScene = sceneOf(long, r.n * 8);
    assert.ok(longScene.frames <= SCENE_FRAMES, 'frames ' + longScene.frames);
    near(longScene.radius, scene.radius, 0.02, 'radius');
    near(longScene.floor, scene.floor, 0.01, 'floor');
    // 合成的人：腳踝離地 0.13、身高約 2.2 個軀幹長（× 0.5 公尺）；地板在腳踝下面 0.06 公尺左右（腳跟、腳尖 0.02～0.03）
    near(scene.floor, 0.05, 0.03, 'floor');
    assert.ok(scene.radius > 0.4 && scene.radius < 1.2, 'radius ' + scene.radius);
    // 原點在兩腳踝中間：footFrame 後兩腳踝左右對稱
    const f = footFrame(pointsAt(r.world, 100));
    near(f[27][0] + f[28][0], 0, 1e-6);
    assert.deepEqual(anchorOf(null), null);
    // 頭：兩耳中間
    const head = headOf(f);
    near(head[1], (f[7][1] + f[8][1]) / 2, 1e-9);
});

test('軌跡：最深那一下（膝蓋 58°）髖往下約 43 公分、往後約 12 公分；側面拍時「左右」是 AI 猜的深度（不寫數字），正面拍時是「前後」、斜 45° 兩個都是', async () => {
    const r = await demo(8);
    const times = Array.from(r.t);
    const world = smoothWorld(r.world, r.n, times);
    const scene = sceneOf(world, r.n);
    const deepest = r.reps.reduce((a, b) => (b.min < a.min ? b : a));
    const range = trackRange(times, r.t.findIndex(t => t >= deepest.bottom), r.reps);
    assert.equal(range.rep, deepest);
    assert.ok(r.t[range.from] >= deepest.start && r.t[range.to] <= deepest.end);
    const track = trackPoints(world, range.from, range.to, 'hip');
    assert.ok(track.length > 20);
    const travel = travelOf(track, scene.axes);
    // 真正的位置（synth.js 的火柴人）：這一下從開始（約 150°）到最低點（58°）髖降約 43 公分；往後最多約 12 公分（在膝蓋 83° 左右，再往下蹲膝蓋往前、屁股又回來一點）
    near(travel.up * 100, 43, 3, 'up');
    near(travel.forward * 100, 12, 2, 'forward');
    assert.deepEqual(travel.guessed, ['left']);
    assert.match(travelLine(travel, 'hip', range.rep), /^第 4 下 髖部（兩邊中間）移動：上下 4\d、前後 1\d 公分（左右是鏡頭前後的方向，AI 猜的深度不準，不列出）$/);
    const guessedOf = async yaw => {
        const d = await demo(yaw);
        const w = smoothWorld(d.world, d.n, Array.from(d.t));
        return travelOf(trackPoints(w, 0, d.n - 1, 'hip'), sceneOf(w, d.n).axes).guessed;
    };
    assert.deepEqual(await guessedOf(85), ['forward']);
    assert.deepEqual(await guessedOf(45), ['forward', 'left']);
    assert.match(travelLine({ up: 0.2, forward: 0.1, left: 0.1, guessed: ['forward', 'left'] }, 'hip', null), /^這 3 秒 髖部（兩邊中間）移動：上下 20 公分（前後、左右是鏡頭前後的方向/);
});

test('再平滑一次（前後 0.15 秒平均）：側面拍時深度方向的假移動少一半以上，上下只少 1.2 公分以內；沒有的格子不補', async () => {
    const noisy = await demo(8), clean = await demo(8, { worldNoise: 0 });
    const leftOf = (r, smooth) => {
        const times = Array.from(r.t);
        const w = smooth ? smoothWorld(r.world, r.n, times) : r.world;
        const axes = sceneOf(w, r.n).axes;
        return r.reps.map(rep => {
            const range = trackRange(times, r.t.findIndex(t => t >= rep.bottom), r.reps);
            return travelOf(trackPoints(w, range.from, range.to, 'hip'), axes);
        });
    };
    const before = leftOf(noisy, false), after = leftOf(noisy, true);
    const sum = (list, k) => list.reduce((s, t) => s + t[k], 0);
    assert.ok(sum(after, 'left') < sum(before, 'left') * 0.5, '假的左右移動 ' + sum(before, 'left') + ' → ' + sum(after, 'left'));
    // 12/22 站直的門檻 160° → 150°：一下的頭尾正在動，平均時多少一點點（最多 1.1 公分，以前 1 公分以內）
    leftOf(clean, false).forEach((t, k) => near(leftOf(clean, true)[k].up, t.up, 0.012, '第 ' + (k + 1) + ' 下上下'));
    // 一條直線（等速移動）平均完還是同一條直線（前後對稱，不會慢半拍）
    const n = 31, times = Array.from({ length: n }, (_, i) => i / 30);
    const line = new Float32Array(n * POINTS * 3).fill(NaN);
    for (let i = 0; i < n; i++) line[i * POINTS * 3] = i / 30;
    line[10 * POINTS * 3] = NaN;
    const out = smoothWorld(line, n, times);
    near(out[20 * POINTS * 3], 20 / 30, 1e-6, '中間的格子');
    assert.ok(Number.isNaN(out[10 * POINTS * 3]), '本來沒有的不補');
    assert.ok(Number.isNaN(out[1]), '本來沒有的點不補');
    assert.equal(SMOOTH_S, 0.15);
    assert.equal(smoothWorld(new Float32Array(0), 5, times).length, 0);
});

test('軌跡的範圍：在某一下裡是那一下，不然是前後各 1.5 秒；棒式寫「第 N 次」；外面來的軌跡名稱', async () => {
    const times = Array.from({ length: 301 }, (_, i) => i / 30);
    const reps = [{ n: 1, start: 2, bottom: 2.5, end: 3 }];
    const inside = trackRange(times, 75, reps);
    assert.equal(inside.rep.n, 1);
    assert.deepEqual([times[inside.from], times[inside.to]], [2, 3]);
    const outside = trackRange(times, 150, reps);
    assert.equal(outside.rep, null);
    near(times[outside.from], 5 - WINDOW_S, 1e-9);
    near(times[outside.to], 5 + WINDOW_S, 1e-9);
    // 檔案開頭：不會變成負的格子
    assert.equal(trackRange(times, 0, []).from, 0);
    assert.equal(repAt(null, 1), null);
    assert.equal(repAt([{ n: 1, start: NaN, end: 3 }], 2), null);
    const travel = { up: 0.012, forward: 0.034, left: 0.005, guessed: [] };
    assert.equal(travelLine(travel, 'hip', { n: 2, start: 0, end: 30, seconds: 28 }), '第 2 次 髖部（兩邊中間）移動：上下 1、前後 3、左右 1 公分');
    assert.equal(travelLine(travel, 'shoulder', null), '這 3 秒 肩膀（兩邊中間）移動：上下 1、前後 3、左右 1 公分');
    assert.equal(travelLine(travel, 'constructor', null), '');
    assert.equal(travelLine(null, 'hip', null), '');
    assert.equal(isTrack('constructor'), false);
    assert.equal(isTrack('__proto__'), false);
    assert.deepEqual(trackPoints(new Float32Array(99), 0, 0, 'constructor'), []);
    assert.equal(trackFor('pushup'), 'shoulder');
    assert.equal(trackFor('constructor'), 'hip');
    assert.ok(TRACK_IDS.every(isTrack));
    assert.equal(travelOf([{ i: 0, p: [0, 0, 0] }], { up: [0, -1, 0], forward: [1, 0, 0], left: [0, 0, 1] }), null);
});

test('壞掉的 3D 座標：整格 NaN 當作沒有、超出範圍、不是整數的格子', () => {
    const world = new Float32Array(POINTS * 3 * 2).fill(NaN);
    world.set([0.1, 0.2, 0.3], 0);
    assert.equal(pointsAt(world, 1), null);
    assert.deepEqual(pointsAt(world, 0)[0], [Math.fround(0.1), Math.fround(0.2), Math.fround(0.3)]);
    assert.equal(pointsAt(world, 0)[1], null);
    assert.equal(pointsAt(world, 2), null);
    assert.equal(pointsAt(world, -1), null);
    assert.equal(pointsAt(world, 0.5), null);
    assert.equal(pointsAt(null, 0), null);
    // 看不到髖、肩：不知道人面向哪裡
    assert.equal(bodyAxes(world, 2), null);
    assert.equal(footFrame(pointsAt(world, 0)), null);
});

// 模擬的人（person.mjs，真的 3D 位置，公尺）→ 錄製檔的 world：yaw 面向哪裡、tilt 手機斜了幾度（往下看）、
//   far(u) 腳被 AI 猜高幾公尺（u 是這一格手肘彎了幾成；斜著拍、面對手機時腳離鏡頭最遠，猜得最不準）
const NAMES = Object.keys(P).sort((a, b) => P[a] - P[b]).slice(0, POINTS);
function lyingWorld(poses, { yaw = 30, tilt = 0, far = () => 0 } = {}) {
    const rad = d => d * Math.PI / 180, f = [Math.cos(rad(yaw)), -Math.sin(rad(yaw))], l = [-f[1], f[0]], c = Math.cos(rad(tilt)), s = Math.sin(rad(tilt));
    const world = new Float32Array(poses.length * POINTS * 3);
    poses.forEach(({ pose, u }, i) => {
        const pts = NAMES.map((name, j) => {
            const [pf, pu, pl] = pose[name];
            const x = f[0] * pf + l[0] * pl, y = -pu - (j >= 27 ? far(u) : 0), z = f[1] * pf + l[1] * pl;
            return [x, y * c + z * s, z * c - y * s];
        });
        const o = [0, 1, 2].map(k => (pts[23][k] + pts[24][k]) / 2);
        pts.forEach((p, j) => p.forEach((v, k) => { world[(i * POINTS + j) * 3 + k] = v - o[k]; }));
    });
    return world;
}
const upTravel = (world, n, lying) => travelOf(trackPoints(world, 0, n - 1, 'shoulder', lying), sceneOf(world, n, lying).axes).up;

test('伏地挺身以手為原點、把地板拉平：腳被猜歪、手機斜了，肩膀上下移動照樣對；深蹲不動', () => {
    const poses = Array.from({ length: 61 }, (_, i) => { const u = 0.5 - 0.5 * Math.cos(i / 60 * 2 * Math.PI); return { u, pose: pushup({ bend: u }) }; }), n = poses.length;
    const shoulder = p => (p.LEFT_SHOULDER[1] + p.RIGHT_SHOULDER[1]) / 2, truth = shoulder(poses[0].pose) - shoulder(poses[30].pose);
    assert.ok(truth > 0.15 && truth < 0.35, '真的往下 ' + truth);
    for (const yaw of [0, 45, 90, 200]) for (const tilt of [0, 12, -8]) {
        const world = lyingWorld(poses, { yaw, tilt, far: u => 0.05 + 0.12 * u }), level = levelFloor(world, n), name = `${yaw}° 斜 ${tilt}°`;
        assert.ok(Math.abs(upTravel(level, n, true) - truth) < 0.02, name + '：' + upTravel(level, n, true) + ' / ' + truth);
        assert.ok(Math.abs(upTravel(world, n, false) - truth) > 0.08, name + '：以前用腳當原點會差很多');
        // 手和腳都在地板上；人沒有被拉長、壓扁
        const p = footFrame(pointsAt(level, 0), true), hand = Math.max(p[15][1], p[16][1]), toe = Math.max(p[31][1], p[32][1]);
        assert.ok(Math.abs(hand - toe) < 0.08, name + '：手和腳差 ' + (hand - toe));
        const raw = pointsAt(world, 0), size = q => Math.hypot(...[0, 1, 2].map(k => q[11][k] - q[27][k]));
        assert.ok(Math.abs(size(p) - size(raw)) < 1e-5);
        const { floor } = sceneOf(level, n, true);
        assert.ok(floor > -0.02 && floor < 0.12, '地板在手掌下面一點點：' + floor);
    }
    // 棒式也是趴著的；斜太多（骨架亂掉）、沒有手或腳：不動
    assert.deepEqual(['pushup', 'plank', 'squat', 'lunge', 'constructor'].map(isLying), [true, true, false, false, false]);
    const hold = Array.from({ length: 5 }, () => ({ u: 0, pose: plank() })), steep = lyingWorld(hold, { yaw: 90, tilt: 50 });
    assert.equal(levelFloor(steep, 5), steep, '斜 ' + 50 + '° 超過 ' + Math.round(MAX_TILT * 180 / Math.PI) + '°');
    const none = new Float32Array(POINTS * 3).fill(NaN);
    assert.equal(levelFloor(none, 1), none);
    assert.equal(anchorOf(pointsAt(none, 0), true), null);
    const one = pointsAt(lyingWorld(hold), 0).map((p, j) => (j === 16 ? null : p));
    assert.deepEqual(anchorOf(one, true), one[15], '只看得到一隻手就用那一隻');
});
