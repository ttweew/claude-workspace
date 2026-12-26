// REHAB26-ViewAngles 的工具（12/27，tools/rehab26.mjs）：只用電腦做的 3D 人，從三個方向拍同一下
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSegments, setsOf, viewAngle, framesOf, scoreSet, repsOf, caught, byDirection, fromProfile, worldKnee, reportLines, SIZE } from '../tools/rehab26.mjs';
import { FPS } from '../tools/rehab24.mjs';
import { squat, film, hump, PHONES } from './person.mjs';

const HEAD = 'video_id;exercise_id;exercise_subtype;person;repetition_number;first_frame;last_frame;person_orientation;correctness_score;error_description;additional_errors';
const csv = (...lines) => [HEAD, ...lines].join('\n') + '\n';

test('標註檔：人用號碼、不留名字；做對的不能有錯誤、做錯的一定要有；看不懂的說清楚', () => {
    const rows = parseSegments(csv('ex6_Anna;6;;Anna;1;30;120;0;1;;', 'ex6_Bob;6;;Bob;1;30;120;45;5;ERR_LIFTED_HEELS;'));
    assert.deepEqual(rows.map(r => [r.person, r.correct, r.error, r.turned]), [[1, true, null, 0], [2, false, 'ERR_LIFTED_HEELS', 45]]);
    assert.throws(() => parseSegments('a;b\n'), /不是 REHAB26/);
    for (const bad of ['ex6_A;6;;A;1;30;120;0;1;ERR_LIFTED_HEELS;', 'ex6_A;6;;A;1;30;120;0;5;;', '../x;6;;A;1;30;120;0;1;;', 'ex6_A;6;;A;1;130;120;0;1;;', 'ex6_A;6;;A;1;30;120;100;1;;']) assert.throws(() => parseSegments(csv(bad)), /第 2 列看不懂/, bad);
});

test('三支手機看到的方向；同一個方向連續做的是一組，三支手機各一段', () => {
    assert.deepEqual([1, 2, 3].map(c => viewAngle(c, 0)), [0, 45, 90]);
    assert.deepEqual([1, 2, 3].map(c => viewAngle(c, 80)), [80, 35, 10]);
    const sets = setsOf(parseSegments(csv('ex6_A;6;;A;1;100;200;0;1;;', 'ex6_A;6;;A;2;210;300;0;1;;', 'ex6_A;6;;A;1;330;400;10;1;;')));
    assert.deepEqual(sets.map(s => [s.camera, s.v, s.from, s.to, s.reps.length]), [[1, 0, 40, 329, 2], [2, 45, 40, 329, 2], [3, 90, 40, 329, 2], [1, 10, 301, 430, 1], [2, 35, 301, 430, 1], [3, 80, 301, 430, 1]]);
});

// 同一個人做幾下，三支手機一起拍 → 三個骨架檔（作者的格式：像素）；mistakes：每一下做錯什麼
function shot(mistakes, turned = 0) {
    const reps = [], deep = u => 172 - 114 * hump(u), pose = m => u => squat({ knee: deep(u), heel: m === 'ERR_LIFTED_HEELS' ? 0.09 * hump(u) : 0, cave: m === 'ERR_KNEES_INSIDE' ? 0.09 * hump(u) : 0 });
    const cameras = [1, 2, 3].map(camera => {
        const there = { x: 0, z: 3, yaw: 90 - viewAngle(camera, turned) }, script = [[3, () => ({ pose: squat({ knee: 172 }), ...there })]];
        for (const m of mistakes) script.push([2.4, u => ({ pose: pose(m)(u), ...there })], [1, () => ({ pose: squat({ knee: 172 }), ...there })]);
        const { frames } = film(script, PHONES.桌上, { frame: { w: SIZE.width, h: SIZE.height }, seed: camera });
        return { shape: [frames.length, 33, 4], data: Float64Array.from(frames.flatMap(f => f.landmarks.flatMap(([x, y, z, vis]) => [x * SIZE.width, y * SIZE.height, z, vis]))) };
    });
    mistakes.forEach((m, i) => reps.push({ first: Math.round((3 + i * 3.4) * FPS), last: Math.round((5.4 + i * 3.4) * FPS), correct: !m, error: m }));
    const set = camera => ({ video: 'ex6_A', exercise: 6, person: 1, turned, camera, v: viewAngle(camera, turned), from: 0, to: cameras[0].shape[0] - 1, reps });
    return Promise.all([1, 2, 3].map(c => scoreSet(set(c), cameras[c - 1])));
}

test('同一下從三個方向拍：側面抓得到腳跟離地、正面抓得到膝蓋內夾；三個方向都數得到', async () => {
    const scored = await shot([null, 'ERR_LIFTED_HEELS', 'ERR_KNEES_INSIDE', null]), rows = repsOf(scored), at = v => rows.filter(r => r.v === v);
    for (const s of scored) assert.deepEqual([s.counts, s.extra], [[1, 1, 1, 1], []], '第 ' + s.set.camera + ' 支');
    assert.deepEqual(caught(at(90), 'ERR_LIFTED_HEELS'), { hit: 1, wrong: 1, alarm: 0, right: 2 });
    assert.deepEqual(caught(at(0), 'ERR_KNEES_INSIDE'), { hit: 1, wrong: 1, alarm: 0, right: 2 });
    assert.equal(caught(at(90), 'ERR_KNEES_INSIDE').hit, 0, '側面看不到膝蓋內夾');
    assert.equal(caught(at(0), 'ERR_LIFTED_HEELS').hit, 0, '正面不看腳跟');
    // 同一下換方向量：斜 45° 比正側面差得多，正面差最多
    const diffs = byDirection(rows), mean = v => diffs.filter(d => d.v === v).reduce((n, d) => n + Math.abs(d.knee), 0) / 4;
    assert.deepEqual([...new Set(diffs.map(d => d.v))].sort((a, b) => a - b), [0, 45]);
    assert.ok(mean(45) > 5 && mean(0) > mean(45), mean(45) + ' ' + mean(0));
});

test('骨架檔的 x、y 寫成像素或 0～1 的比例都讀得對', () => {
    const at = (x, y) => Float64Array.from({ length: 200 * 33 * 4 }, (_, i) => [x, y, 0, 0.9][i % 4]), set = { from: 5, to: 5 };
    for (const [x, y] of [[540, 960], [0.5, 0.5]]) assert.deepEqual(framesOf({ shape: [200, 33, 4], data: at(x, y) }, set)[0].raw[7], { x: 0.5, y: 0.5, z: 0, visibility: 0.9 });
});

test('沒偵測到人的格子（NaN）當作沒有人；報告每一段都有字，沒有 NaN；影片比標註短也不會壞', async () => {
    const data = new Float64Array(3 * 33 * 4).fill(100);
    data[33 * 4] = NaN;
    const frames = framesOf({ shape: [3, 33, 4], data }, { from: 0, to: 9 });
    assert.deepEqual(frames.map(f => f.raw === null), [false, true, false]);
    assert.throws(() => framesOf({ shape: [3, 17, 4], data }, { from: 0, to: 2 }), /33 點/);
    const lines = reportLines(await shot([null, 'ERR_SHALLOW_SQUAT', 'ERR_KNEES_FORWARD'])).join('\n');
    for (const part of ['3 下深蹲 × 3 支手機', '| 90° | 3 | 100% |', '| 太淺 |', '膝蓋超過腳尖（1 下）', '## 同一下，換個方向量差幾度']) assert.ok(lines.includes(part), part + '\n' + lines);
    assert.ok(!/NaN|undefined|Infinity/.test(lines), lines);
});

test('每個方向和同一個人在正側面的中位數比：只看做對的、靠近鏡頭的那條腿；沒有正側面的人不比', () => {
    const row = (person, v, knee, thigh, world = null, correct = true) => ({ person, v, near: 'LEFT', lowest: { LEFT: { knee, thigh }, RIGHT: { knee: 1, thigh: 1 } }, world, label: { correct } });
    const out = fromProfile([row(1, 90, 60, -4), row(1, 90, 64, -2), row(1, 85, 70, 6), row(1, 45, 90, 20, 75), row(1, 45, 10, 10, null, false), row(2, 45, 90, 20)]);
    assert.deepEqual(out.map(d => [d.v, d.knee, d.thigh, d.world]), [[90, -4, -2, null], [90, 0, 0, null], [85, 6, 8, null], [45, 26, 22, 11]]);
});

test('MediaPipe 的 3D 膝蓋：兩腳平均、這一下最低的那一格；量不到的格子跳過', () => {
    const n = 4, data = new Float64Array(n * 33 * 4), put = (f, j, x, y) => { data[(f * 33 + j) * 4] = x; data[(f * 33 + j) * 4 + 1] = y; };
    // 髖在上、膝在原點、踝往旁邊：180°、90°、（NaN）、120°
    [[0, 1], [1, 0], [NaN, NaN], [Math.sin(Math.PI / 3), Math.cos(Math.PI / 3)]].forEach(([x, y], f) => { for (const [h, k, a] of [[23, 25, 27], [24, 26, 28]]) { put(f, h, 0, -1); put(f, k, 0, 0); put(f, a, x, y); } });
    const low = (first, last) => Math.round(worldKnee({ shape: [n, 33, 4], data }, { first, last }));
    assert.deepEqual([low(0, 3), low(2, 3), low(0, 0), low(3, 99)], [90, 120, 180, 120]);
    assert.equal(worldKnee({ shape: [n, 33, 4], data }, { first: 2, last: 2 }), null);
});
