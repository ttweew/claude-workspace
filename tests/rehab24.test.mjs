// REHAB24-6 的工具（12/27，tools/rehab24.mjs）：只用電腦做的 3D 人（tests/person.mjs），沒有真人影片、沒有動捕資料
//   同一個 3D 人，一邊拍成影片裡的 33 個點、一邊當成動捕的標準答案，網站算出來要對得起來
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSegments, setsOf, legAngles, truthSeries, labelOf, scoreSet, scoreOther, depthSummary, judgeSummary, reportLines, spread, range, countSummary, lagOf, LEAD, TAIL, FPS } from '../tools/rehab24.mjs';
import { squat, lunge, film, hump, PHONES } from './person.mjs';

const HEAD = 'video_id;repetition_number;exercise_id;person_id;first_frame;last_frame;cam17_orientation;mocap_erroneous;exercise_subtype;lights_on;extra_person_in_cam17;extra_person_in_cam18;correctness';
const csv = (...lines) => [HEAD, ...lines].join('\n') + '\n';

test('標註檔：每一下的格子、方向、對錯、旁邊有沒有人；欄位不對、看不懂的一列說清楚', () => {
    const [a, b] = parseSegments('\ufeff' + csv('PM_008;1;6;1;100;220;front;0;;0;1;0;1', 'PM_117b;2;5;9;615;700;half-profile;1;front leg left;1;2;3;0'));
    assert.deepEqual(a, { video: 'PM_008', exercise: 6, person: 1, first: 100, last: 220, facing: 'front', badMocap: false, dark: true, others: { 17: 1, 18: 0 }, correct: true });
    assert.deepEqual([b.video, b.badMocap, b.dark, b.others, b.correct], ['PM_117b', true, false, { 17: 2, 18: 3 }, false]);
    assert.throws(() => parseSegments('a;b\n1;2'), /不是 REHAB24-6/);
    for (const bad of ['../x;1;6;1;100;220;front;0;;0;1;0;1', 'PM_008;1;7;1;100;220;front;0;;0;1;0;1', 'PM_008;1;6;1;100;220;constructor;0;;0;1;0;1', 'PM_008;1;6;1;220;100;front;0;;0;1;0;1']) assert.throws(() => parseSegments(csv(bad)), /第 2 列看不懂/, bad);
});

test('一組：同一支影片、同一個方向連續做的；前 2 秒、後 1 秒，不碰到前後的組；兩台攝影機各拍到哪一面', () => {
    const sets = setsOf(parseSegments(csv('PM_1;1;6;1;500;600;front;0;;1;0;0;1', 'PM_1;2;6;1;601;700;front;0;;1;0;0;1', 'PM_1;3;6;1;710;800;half-profile;0;;1;0;0;0', 'PM_1;4;6;1;900;990;front;0;;1;0;0;1', 'PM_2;1;3;2;20;90;profile;0;;1;0;0;1')));
    assert.deepEqual(sets.map(s => [s.name, s.view, s.from, s.to, s.reps.length]), [
        ['PM_1_0_c17', 'front', 500 - LEAD, 709, 2], ['PM_1_0_c18', 'side', 500 - LEAD, 709, 2],
        ['PM_1_1_c17', 'half', 701, 800 + TAIL, 1], ['PM_1_1_c18', 'half', 701, 800 + TAIL, 1],
        ['PM_1_2_c17', 'front', 840, 990 + TAIL, 1], ['PM_1_2_c18', 'side', 840, 990 + TAIL, 1],
        ['PM_2_0_c17', 'side', 0, 90 + TAIL, 1], ['PM_2_0_c18', 'front', 0, 90 + TAIL, 1]
    ]);
});

test('標準答案的角度：站直 180°、大腿垂直 90°；坐下膝蓋 90°、大腿平行 0°；屁股比膝蓋低是負的', () => {
    const leg = (hip, knee, ankle) => legAngles(n => (n.endsWith('UpLeg') ? hip : n.endsWith('Leg') ? knee : ankle)).LEFT;
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≈ ' + b);
    let r = leg([0, 1, 0], [0, 0.5, 0], [0, 0, 0]); near(r.knee, 180); near(r.thigh, 90);
    r = leg([-0.4, 0.5, 0.1], [0, 0.5, 0.1], [0, 0.1, 0.1]); near(r.knee, 90); near(r.thigh, 0);
    r = leg([-0.4, 0.3, 0], [0, 0.5, 0], [0, 0.1, 0]); assert.ok(r.thigh < -20 && r.thigh > -30);
    // 往旁邊（z）張開也算進 3D 的長度
    r = leg([0, 0.5 + 0.3, 0.3], [0, 0.5, 0], [0, 0, 0]); near(r.thigh, 45);
});

// 3D 的人做 n 下：影片的點（film）＋動捕（同一個姿勢的 3D 座標）；up 站直停幾秒
const NAMES = { UpLeg: '_HIP', Leg: '_KNEE', Foot: '_ANKLE' }, JOINTS = ['Left', 'Right'].flatMap(s => Object.keys(NAMES).map(n => s + n));
function acted(pose, { n = 4, sec = 2.4, rest = 1, exercise = 6, yaw = 0 } = {}) {
    const there = { x: 0, z: 3, yaw }, script = [[3, () => ({ pose: pose(0), ...there })]], reps = [];
    let t = 3;
    for (let i = 0; i < n; i++) {
        script.push([sec, u => ({ pose: pose(hump(u)), ...there })], [rest, () => ({ pose: pose(0), ...there })]);
        reps.push({ first: Math.round(t * FPS), last: Math.round((t + sec) * FPS), correct: true, badMocap: false, others: { 17: 0, 18: 0 } });
        t += sec + rest;
    }
    const recording = film(script, PHONES.桌上, { workout: exercise === 6 ? 'squat' : 'lunge' }), frames = [];
    let k = 0, start = 0;
    for (const f of recording.frames) {
        const now = f.t / 1000;
        while (k < script.length - 1 && now >= start + script[k][0] - 1e-9) start += script[k++][0];
        const p = script[k][1]((now - start) / script[k][0]).pose;
        frames.push(JOINTS.flatMap(j => p[(j.startsWith('Left') ? 'LEFT' : 'RIGHT') + NAMES[j.replace(/^Left|^Right/, '')]]));
    }
    return { set: { name: 'x', video: 'x', exercise, person: 1, camera: 18, view: 'side', from: 0, to: recording.frames.length - 1, reps }, text: JSON.stringify(recording), truth: truthSeries({ joints: JOINTS, frames }) };
}

test('深蹲：側面拍，一下對一下；膝蓋、大腿最低的角度和 3D 的人差在 4° 以內，深度一樣', async () => {
    const { set, text, truth } = acted(h => squat({ knee: 172 - 112 * h })), s = await scoreSet(set, text, truth);
    assert.deepEqual([s.counts, s.extra], [[1, 1, 1, 1], []]);
    assert.ok(s.view.side > 0 && s.view.front === 0);
    for (const r of s.reps) {
        assert.ok(Math.abs(r.min - r.trueMin) < 4, '膝蓋 ' + r.min + ' ' + r.trueMin);
        assert.ok(Math.abs(r.level - r.trueLevel) < 4, '大腿 ' + r.level + ' ' + r.trueLevel);
        assert.equal(r.depth, r.trueDepth);
    }
    const lag = lagOf(s.reps, new Map([['x', truth]]));
    assert.ok(lag.best.frames >= 0 && lag.best.frames <= 5 && lag.best.mean <= lag.zero.mean);
});

test('弓箭步：取兩腳比較直的那一腳，和動捕同一條公式；動捕標「有錯」的不算角度，次數照算', async () => {
    const { set, text, truth } = acted(h => lunge({ u: h, step: h, front: 'LEFT', drop: 0.33 }), { exercise: 5 });
    set.reps[1].badMocap = true;
    const s = await scoreSet(set, text, truth);
    assert.deepEqual(s.counts, [1, 1, 1, 1]);
    assert.deepEqual(s.reps.map(r => r.trueMin === undefined), [false, true, false, false]);
    for (const r of s.reps.filter(r => r.trueMin !== undefined)) assert.ok(Math.abs(r.min - r.trueMin) < 6, r.min + ' ' + r.trueMin);
});

test('標註以外多數的、漏掉的、一段數成兩下的分開算', async () => {
    const { set, text, truth } = acted(h => squat({ knee: 172 - 112 * h })), [a, b, c, d] = set.reps;
    // 第 2 下沒有標註；第 3、4 下標成同一段；最後多標一段沒有人做的
    set.reps = [a, { ...c, last: d.last }, { ...d, first: d.last + 5, last: d.last + 20 }];
    const s = await scoreSet(set, text, truth);
    assert.deepEqual(s.counts, [1, 2, 0]);
    assert.equal(s.extra.length, 1);
    assert.ok(s.extra[0] > b.first && s.extra[0] < b.last, '寫出是影片的第幾格');
    assert.deepEqual(countSummary([s]), { sets: 1, reps: 3, exact: 1, missed: 1, twice: 1, extra: 1, setsRight: 0 });
    assert.equal(labelOf({ bottom: (a.first + 10) / FPS }, set), 0);
    assert.equal(labelOf({ bottom: (a.first - 3) / FPS }, set), -1);
});

test('差幾度的整理；95% 範圍照人抽、每次算都一樣；只有一個人時範圍就是那個數字', () => {
    const s = spread([-6, 2, 4, -1, 12]);
    assert.deepEqual([s.n, s.median, s.mean, s.p90, s.within5, s.within10, s.bias], [5, 4, 5, 12, 0.6, 0.8, 2]);
    assert.equal(spread([]), null);
    const rows = [1, 1, 1, 2, 2, 3].map((person, i) => ({ person, d: i })), mean = l => l.reduce((n, r) => n + r.d, 0) / l.length;
    const r = range(rows, mean);
    assert.deepEqual(r, range(rows, mean));
    assert.ok(r[0] >= 1 && r[0] < 2.5 && r[1] > 2.5 && r[1] <= 5, String(r));
    assert.deepEqual(range(rows.filter(x => x.person === 1), mean), [1, 1]);
});

test('深度：照網站的門檻分三級，差一級、差兩級分開；離門檻 5° 以外的另外算；對錯四格', () => {
    const rep = (trueDepth, trueLevel, depth, correct = true, errors = []) => ({ trueDepth, trueLevel, depth, errors, label: { correct } });
    const rows = [rep('good', -10, 'good'), rep('good', 2, 'close'), rep('close', 17, 'close'), rep('shallow', 50, 'good', false, ['lean']), rep('shallow', 33, 'close', false), { depth: 'good', errors: [], label: { correct: true } }];
    const d = depthSummary(rows);
    assert.deepEqual(d.all, { n: 5, same: 2, two: 1 });
    assert.deepEqual(d.far, { n: 3, same: 2, two: 1 }, '2° 和 33° 離門檻不到 5°');
    assert.deepEqual(d.table, [[1, 1, 0], [0, 1, 0], [1, 1, 0]]);
    assert.deepEqual(judgeSummary(rows, r => r.errors.length > 0 || r.depth !== 'good'), { tp: 2, fn: 0, fp: 2, tn: 2 });
    assert.deepEqual(judgeSummary(rows, r => r.errors.length > 0), { tp: 1, fn: 1, fp: 0, tn: 4 });
});

test('做別的動作：站著抬手不會被數；報告每一段都有字，沒有 NaN', async () => {
    const { set, text, truth } = acted(h => squat({ knee: 172 - 112 * h })), scored = await scoreSet(set, text, truth);
    const still = film([[8, () => ({ pose: squat(), x: 0, z: 3, yaw: 0 })]], PHONES.桌上);
    const other = await scoreOther({ label: '手臂外展', reps: 0, counts: { squat: 0, lunge: 0, pushup: 0, plank: 0 }, activity: {} }, { reps: [1, 2, 3] }, JSON.stringify(still));
    assert.deepEqual([other.reps, other.counts], [3, { squat: 0, lunge: 0, pushup: 0, plank: 0 }]);
    const lines = reportLines([scored], new Map([['x', truth]]), [other]).join('\n');
    for (const part of ['## 次數', '| 深蹲 | 側面 | 1 | 4 | 4（100%） | 0 | 0 | 0 | 1 |', '深蹲：大腿離水平幾度', '和動捕一樣：4／4（100%）', '## 拍攝角度', '| 側面 | 100% | 0% | 0% | 0% |', '| 手臂外展 | 3 | 0 | 0 | 0 | 0 |']) assert.ok(lines.includes(part), part + '\n' + lines);
    assert.ok(!/NaN|undefined|Infinity/.test(lines), lines);
});
