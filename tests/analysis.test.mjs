// 動作判斷（js/analysis/）：關節角度、深蹲次數與深度、入鏡提示
import test from 'node:test';
import assert from 'node:assert/strict';
import { angleAt, computeAngles } from '../js/analysis/angles.js';
import { depthOf, levelText, thighLevel, SquatCounter } from '../js/analysis/squat.js';
import { framingAdvice, readyHint, HANDS_READY, LEGS_BLOCKED } from '../js/analysis/framing.js';
import { P } from '../js/skeleton/landmarks.js';
import { parseRecording, analyzeRecording } from '../js/data/replay-core.js';
import { makeDemoRecording, squatPose } from './helpers.mjs';

test('角度：直角 90°、伸直 180°、三點重疊時沒有角度', () => {
    const p = (x, y) => ({ x, y, z: 0 });
    assert.equal(Math.round(angleAt(p(0, 1), p(0, 0), p(1, 0))), 90);
    assert.equal(Math.round(angleAt(p(0, 1), p(0, 0), p(0, -1))), 180);
    assert.equal(angleAt(p(0, 0), p(0, 0), p(1, 0)), null);
});

test('深蹲的深度看大腿離水平幾度（docs/standards.md）：差 5° 以內或更低 蹲到位、30° 以內 再低一點、更多 太淺', () => {
    assert.deepEqual([-20, 0, 5, 5.1, 30, 30.1, 85].map(depthOf), ['good', 'good', 'good', 'close', 'close', 'shallow', 'shallow']);
    assert.deepEqual([12.4, 0.3, -8.2].map(levelText), ['差 12°', '平行', '低 8°']);
});

test('大腿離水平幾度：人面向左邊、右邊都一樣；膝蓋角度用哪一側，大腿就看哪一側；手機歪很多（超過 12°）才扣掉', () => {
    const at = (level, tilt = 0, flip = false) => {
        const p = squatPose(70, 'side', level), a = tilt * Math.PI / 180;
        // 整個畫面轉 tilt 度（手機歪）：y 往下是正的，站直的人頭會往右倒
        p.landmarks = p.landmarks.map(({ x, y, ...q }) => { const u = (flip ? 1 - x : x) - 0.5, v = y - 0.5; return { ...q, x: 0.5 + u * Math.cos(a) - v * Math.sin(a), y: 0.5 + u * Math.sin(a) + v * Math.cos(a) }; });
        return p;
    };
    for (const flip of [false, true]) for (const level of [80, 30, 5, 0, -15]) {
        assert.ok(Math.abs(thighLevel(at(level, 0, flip), { side: 'LEFT', tilt: 0 }) - level) < 1e-9);
        for (const tilt of [15, -20]) assert.ok(Math.abs(thighLevel(at(level, tilt, flip), { side: 'LEFT', tilt }) - level) < 1e-6, level + ' 歪 ' + tilt);
        // 歪一點點不扣：人站直時髖和腳踝本來就差幾度，不是手機歪
        assert.ok(Math.abs(thighLevel(at(level, 0, flip), { side: 'LEFT', tilt: 10 }) - level) < 1e-9);
    }
    const p = at(20);
    p.angles.LEFT_KNEE = null;
    p.landmarks[P.LEFT_KNEE] = { x: 0.9, y: 0.1, z: 0, visibility: 0.1 };
    assert.ok(Math.abs(thighLevel(p, { side: 'LEFT', tilt: 0 }) - 20) < 1e-9, '左邊看不到就看右邊');
});

test('深度看大腿，次數看膝蓋：膝蓋一樣彎到 80°，小腿直的人大腿已經平行（到位）、小腿往前倒的人還差 25°（再低一點）', () => {
    const run = level => {
        const counter = new SquatCounter(), seq = [...Array(10).fill([170, 85])];
        for (let i = 1; i <= 30; i++) seq.push([170 - 90 * i / 30, 85 + (level - 85) * i / 30]);
        for (let i = 29; i >= 0; i--) seq.push([170 - 90 * i / 30, 85 + (level - 85) * i / 30]);
        seq.forEach(([knee, l], i) => counter.update(squatPose(knee, 'side', l), i * 33));
        return counter.reps;
    };
    const [a] = run(4), [b] = run(25);
    assert.deepEqual([Math.round(a.min), Math.round(a.level), a.depth], [80, 4, 'good']);
    assert.deepEqual([Math.round(b.min), Math.round(b.level), b.depth], [80, 25, 'close']);
});

const analyze = async options => {
    const rec = makeDemoRecording(options);
    return analyzeRecording(parseRecording(JSON.stringify(rec)), rec.meta.videoWidth, rec.meta.videoHeight, { lab: true });
};

test('深蹲：側面拍 5 下全部算到，最低膝蓋角度誤差 5° 以內', async () => {
    const depths = [95, 85, 125, 80, 92];
    const r = await analyze({ yaw: 5, depths });
    assert.equal(r.reps.length, 5);
    r.reps.forEach((rep, i) => assert.ok(Math.abs(rep.minKnee - depths[i]) <= 5, `第 ${i + 1} 下：${rep.minKnee.toFixed(1)}° vs ${depths[i]}°`));
});

test('深蹲：正面拍只數次數（看屁股的高度，12/14 起）：沒有角度、深度；太淺的那一下（125°）屁股沒降到門檻不算', async () => {
    const r = await analyze({ yaw: 85 });
    assert.equal(r.reps.length, 4, r.reps.map(x => x.minRatio.toFixed(2)).join());
    assert.ok(r.reps.every(x => x.front === true && x.min === null && x.minKnee === null && x.depth === null));
});

test('深蹲：只是小幅晃動不會誤算', async () => {
    const r = await analyze({ yaw: 5, depths: [150, 148, 152] });
    assert.equal(r.reps.length, 0);
});

// 手機放得比較高、往下拍：越下面的部位在畫面上縮得越多（第一次真實錄影：站直時小腿只有軀幹的 0.37 倍）
// 用合成的正面站姿，把髖部以下往髖部壓扁成 45%，模仿這種畫面
test('肢體太短：手機放高往下拍時，站直的膝蓋仍然有角度', () => {
    const frame = makeDemoRecording({ yaw: 85, depths: [], lead: 1 }).frames[10];
    const hipY = (frame.landmarks[23][1] + frame.landmarks[24][1]) / 2;
    const l = frame.landmarks.map(([x, y, z, visibility], i) => ({ x, y: i >= 25 ? hipY + (y - hipY) * 0.45 : y, z, visibility }));
    const a = computeAngles(l, 640, 480);
    assert.ok(a.LEFT_KNEE !== null && a.LEFT_KNEE > 165, '左膝 ' + a.LEFT_KNEE);
    assert.ok(a.RIGHT_KNEE !== null && a.RIGHT_KNEE > 165, '右膝 ' + a.RIGHT_KNEE);
});

test('肢體太短：大腿朝著鏡頭（畫面上只剩 3 成長）時不給膝蓋角度（給了會錯很多）', () => {
    const frame = makeDemoRecording({ yaw: 85, depths: [], lead: 1 }).frames[10];
    const l = frame.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
    // 左腿：膝蓋往髖部縮到 3 成，小腿、腳跟著平移（小腿長度不變）
    const hip = l[23], knee = l[25];
    const dx = (hip.x - knee.x) * 0.7, dy = (hip.y - knee.y) * 0.7;
    for (const i of [25, 27, 29, 31]) { l[i].x += dx; l[i].y += dy; }
    const a = computeAngles(l, 640, 480);
    assert.equal(a.LEFT_KNEE, null);
    assert.ok(a.RIGHT_KNEE !== null, '另一腳照常給角度');
});

test('深蹲：側面蹲到底、起身時轉成正面，站直了也算這一下', async () => {
    const counter = new SquatCounter();
    const pose = squatPose;
    let t = 0;
    const run = (knee, view, ms) => { for (let e = 0; e < ms; e += 33) counter.update(pose(knee, view), t += 33); };
    run(175, 'side', 500);          // 側面站直
    run(80, 'side', 800);           // 側面蹲到底
    run(120, 'front', 400);         // 起身時轉成正面
    run(175, 'front', 500);         // 正面站直
    assert.equal(counter.reps.length, 1);
    assert.equal(Math.round(counter.reps[0].minKnee), 80, '最低角度用側面量到的');
    run(80, 'front', 1500);         // 一直正面蹲：不算
    run(175, 'front', 500);
    assert.equal(counter.reps.length, 1);
});

test('深蹲：斜側面拍時站直的那幾格被判斷成正面，下一下照樣算；正面蹲下去的不算（10/20 教練影片）', async () => {
    const counter = new SquatCounter();
    const pose = squatPose;
    let t = 0;
    const run = (knee, view, ms) => { for (let e = 0; e < ms; e += 33) counter.update(pose(knee, view), t += 33); };
    run(175, 'side', 500);
    run(80, 'oblique', 800);
    run(165, 'front', 1600);        // 站直的時候被判斷成正面，而且超過 1.5 秒
    run(150, 'oblique', 200);       // 轉回斜側面馬上往下蹲
    run(80, 'oblique', 800);
    run(175, 'oblique', 500);
    assert.equal(counter.reps.length, 2, '第二下也要算（以前一直等站直，漏算）');
    run(175, 'front', 500);         // 正面站直
    run(80, 'front', 1000);         // 正面蹲下去：量不到深度
    run(120, 'side', 300);          // 起身途中才轉回側面
    run(175, 'side', 500);
    assert.equal(counter.reps.length, 2, '正面蹲下去的那一下不算');
});

// 入鏡提示用的側面骨架：靠鏡頭的左側看得到，右側被身體擋住（可信度低，位置和左側差不多）
function sidePose(points) {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.3 }));
    for (const [k, [x, y, v = 0.95]] of Object.entries(points)) {
        lm[P['LEFT_' + k] ?? P[k]] = { x, y, z: 0, visibility: v };
        if (P['RIGHT_' + k] !== undefined) lm[P['RIGHT_' + k]] = { x: x + 0.01, y, z: 0, visibility: 0.3 };
    }
    return lm;
}
const STAND = { NOSE: [0.5, 0.15], SHOULDER: [0.5, 0.25], HIP: [0.5, 0.5], KNEE: [0.5, 0.7], ANKLE: [0.5, 0.9] };

test('入鏡提示：伏地挺身手撐好時，腳被身體擋住（面對手機）當作站好了；其他的提示照舊', () => {
    assert.equal(readyHint(LEGS_BLOCKED, true), HANDS_READY);
    assert.equal(HANDS_READY.kind, 'ok');
    assert.equal(readyHint(LEGS_BLOCKED, false), LEGS_BLOCKED, '還沒撐好：照樣說看不到腳');
    for (const text of ['看不到腳，請再往後退一點', '太近了，請往後退，讓全身入鏡', '離太遠了，可以往前一點']) {
        const hint = { text, kind: 'warn' };
        assert.equal(readyHint(hint, true), hint, text);
    }
});

test('入鏡提示：側面站好時「已偵測到全身」；腳真的出了畫面才叫人往後退', () => {
    assert.equal(framingAdvice(sidePose(STAND)).text, '已偵測到全身');
    // 走太近：膝蓋、腳踝估計在畫面下緣外
    const close = sidePose({ ...STAND, HIP: [0.5, 0.75], KNEE: [0.5, 0.98, 0.4], ANKLE: [0.5, 1.15, 0.2] });
    assert.equal(framingAdvice(close).text, '看不到腳，請再往後退一點');
});

test('入鏡提示：蹲低時腳被擋住（位置還在畫面裡）不叫人往後退', () => {
    // 真實錄影：蹲低、腳踝被擋住，AI 估計的腳踝在畫面 0.65 的高度
    const low = sidePose({ NOSE: [0.45, 0.4], SHOULDER: [0.48, 0.45], HIP: [0.42, 0.6], KNEE: [0.55, 0.66, 0.4], ANKLE: [0.5, 0.67, 0.3] });
    assert.equal(framingAdvice(low).text, '看不到腳，可能被擋住了');
});

test('入鏡提示：蹲到底時人沒有變小，不提示「離太遠」；真的站很遠才提示', () => {
    // 站著時頭到腳 0.32（不算遠）的人蹲到底：頭到腳只剩約 0.2
    const squat = sidePose({ NOSE: [0.52, 0.52], SHOULDER: [0.51, 0.55], HIP: [0.44, 0.64], KNEE: [0.54, 0.65], ANKLE: [0.5, 0.72] });
    assert.notEqual(framingAdvice(squat).text, '離太遠了，可以往前一點');
    // 站很遠：頭到腳 0.2
    const far = sidePose({ NOSE: [0.5, 0.4], SHOULDER: [0.5, 0.43], HIP: [0.5, 0.5], KNEE: [0.5, 0.55], ANKLE: [0.5, 0.6] });
    assert.equal(framingAdvice(far).text, '離太遠了，可以往前一點');
});

// 12/23：以前趴著的人看佔畫面幾成寬，手機直拿時畫面窄，佔 0.3 也只有 144 像素，伏地挺身已經開始漏數了還不提醒
test('入鏡提示：站著、趴著用同一把尺（畫面的長邊），手機直拿、橫拿都一樣', () => {
    const lie = w => sidePose({ NOSE: [0.5 + w / 2, 0.55], SHOULDER: [0.5 + w * 0.35, 0.6], HIP: [0.5, 0.62], KNEE: [0.5 - w * 0.25, 0.63], ANKLE: [0.5 - w / 2, 0.64] });
    const tooFar = (pose, aspect) => framingAdvice(pose, aspect).text === '離太遠了，可以往前一點';
    assert.deepEqual([tooFar(lie(0.3), 3 / 4), tooFar(lie(0.36), 3 / 4)], [true, false], '直拿：寬度 0.3 是長邊的 0.225');
    assert.deepEqual([tooFar(lie(0.22), 4 / 3), tooFar(lie(0.3), 4 / 3)], [true, false], '橫拿：寬度就是長邊');
    const stand = h => sidePose({ NOSE: [0.5, 0.9 - h], SHOULDER: [0.5, 0.9 - h * 0.85], HIP: [0.5, 0.9 - h * 0.55], KNEE: [0.5, 0.9 - h * 0.28], ANKLE: [0.5, 0.9] });
    assert.deepEqual([tooFar(stand(0.23), 3 / 4), tooFar(stand(0.27), 3 / 4)], [true, false], '直拿站著：和以前一樣');
    assert.deepEqual([tooFar(stand(0.3), 4 / 3), tooFar(stand(0.36), 4 / 3)], [true, false], '橫拿的畫面矮，同樣的比例像素比較少');
});

// ---------- 光線偵測（js/analysis/light.js） ----------
test('光線：平均亮度用人眼加權；連續 3 秒太暗才提醒、回到 60 以上才收起來', async () => {
    const { averageLuma, LightMeter } = await import('../js/analysis/light.js');
    assert.equal(Math.round(averageLuma(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]))), 128);
    assert.equal(Math.round(averageLuma(new Uint8ClampedArray([0, 255, 0, 255]))), 150, '綠色看起來比較亮');
    const m = new LightMeter();
    assert.equal(m.update(30), false);
    assert.equal(m.update(30), false);
    assert.equal(m.update(80), false, '中間亮一秒：重新算');
    assert.equal(m.update(30), false);
    assert.equal(m.update(30), false);
    assert.equal(m.update(30), true, '連續 3 秒太暗');
    assert.equal(m.update(55), true, '55 還不夠亮，不收');
    assert.equal(m.update(65), false, '回到 60 以上收起來');
});
