// 角度準不準的工具（12/26，tools/coco.mjs）：只用自己做的假標註（沒有照片、沒有真人資料）
//   挑誰（一群人、太小、腳沒標到的不要）、角度和網站同一套算法、AI 沒找到人和找到旁邊的人不算、看不清楚的不算、
//   左右腳認反看得出來、中位數和平均、人工標註自己的誤差；第二部分（膝蓋都彎著的人）對到同一條腿才比、大腿用網站自己的算法；報告的字
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pickPeople, pickBent, comparePerson, compareAll, compareBent, compareBentAll, humanAngle, summary, labelNoise, thighOf, reportLines, main, SAME_PERSON, MIN_HEIGHT, SIGMA } from '../tools/coco.mjs';
import { computeAngles } from '../js/analysis/angles.js';
import { P } from '../js/skeleton/landmarks.js';

const NAMES = ['nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear', 'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow', 'left_wrist', 'right_wrist',
    'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle'];
// 側身站著的人（像素）：左腿的膝蓋彎 90°、右腿是直的
const BODY = { left_shoulder: [100, 60], right_shoulder: [104, 60], left_hip: [100, 160], right_hip: [104, 160], left_knee: [180, 160], right_knee: [104, 240], left_ankle: [180, 240], right_ankle: [104, 320],
    left_elbow: [100, 110], left_wrist: [150, 110] };
const keypoints = (body = BODY, hide = []) => NAMES.flatMap(n => (body[n] ? [...body[n], hide.includes(n) ? 1 : 2] : [0, 0, 0]));
const annotation = (id, more = {}) => ({ id, image_id: 1, iscrowd: 0, bbox: [90, 40, 100, 300], area: 9000, keypoints: keypoints(), ...more });
const coco = annotations => ({ categories: [{ keypoints: NAMES }], images: [{ id: 1, file_name: 'a.jpg', width: 400, height: 400 }], annotations });
// AI 看到的：預設和人工標的一模一樣；swap：左右腳認反；shift：整個人移開幾個像素
function seen(person, { swap = false, shift = 0, angles = {}, view = 'side', near = 'LEFT' } = {}) {
    const other = n => (/_(knee|ankle)$/.test(n) && swap ? n.replace(/^left|^right/, s => (s === 'left' ? 'right' : 'left')) : n);
    const points = Object.fromEntries(NAMES.slice(5).map(n => { const [x, y] = person.points[NAMES.indexOf(other(n))]; return [n.toUpperCase(), [x + shift, y, 1]]; }));
    return { view, near, points, angles: { LEFT_KNEE: 90, RIGHT_KNEE: 180, LEFT_HIP: 90, RIGHT_HIP: 180, LEFT_ELBOW: 90, RIGHT_ELBOW: null, ...angles } };
}

test('挑誰：一群人、框太小、腳踝沒標看得到的不要；不是 COCO 的檔案說清楚', () => {
    const list = pickPeople(coco([annotation(1), annotation(2, { iscrowd: 1 }), annotation(3, { bbox: [90, 40, 100, MIN_HEIGHT - 1] }),
        annotation(4, { keypoints: keypoints(BODY, ['left_ankle', 'right_ankle']) }), annotation(5, { keypoints: keypoints(BODY, ['right_ankle']) }), annotation(6, { image_id: 99 })]));
    assert.deepEqual(list.map(p => p.id), [1, 5], '一隻腳標到就要');
    assert.deepEqual([list[0].file, list[0].width, list[0].box[3], list[0].area], ['a.jpg', 400, 300, 9000]);
    assert.throws(() => pickPeople({}), /不是 COCO/);
    assert.throws(() => pickPeople({ categories: [{ keypoints: ['a'] }], images: [], annotations: [] }), /不是 COCO/);
});

test('人工標的角度：和網站算角度同一套；少標一個點就不算', () => {
    const [person] = pickPeople(coco([annotation(1, { keypoints: keypoints(BODY, ['right_ankle']) })]));
    const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.99 }));
    for (const [n, [x, y]] of Object.entries(BODY)) lm[P[n.toUpperCase()]] = { x: x / 400, y: y / 400, z: 0, visibility: 0.99 };
    const site = computeAngles(lm, 400, 400);
    for (const joint of ['knee', 'hip', 'elbow']) assert.ok(Math.abs(humanAngle(person, 'left', joint) - site['LEFT_' + joint.toUpperCase()]) < 1e-6, joint);
    assert.equal(Math.round(humanAngle(person, 'left', 'knee')), 90);
    assert.equal(humanAngle(person, 'right', 'knee'), null);
    assert.equal(humanAngle(person, 'right', 'elbow'), null);
});

test('AI 沒找到人、找到旁邊的人不算；看不清楚的記下來、不算進差幾度；哪一側靠近鏡頭、什麼方向都留著', () => {
    const people = pickPeople(coco([1, 2, 3, 4].map(id => annotation(id))));
    assert.equal(comparePerson(people[0], null), 'none');
    assert.equal(comparePerson(people[0], seen(people[0], { shift: SAME_PERSON * 300 + 1 })), 'other');
    assert.notEqual(comparePerson(people[0], seen(people[0], { shift: SAME_PERSON * 300 - 1 })), 'other');
    const r = compareAll(people, { 1: seen(people[0], { angles: { LEFT_KNEE: 97 } }), 2: null, 3: seen(people[2], { shift: 200 }), 4: seen(people[3], { angles: { LEFT_KNEE: null }, view: 'front' }) });
    assert.deepEqual([r.people, r.none, r.other, r.knees, r.unseen], [4, 1, 1, 4, 1]);
    assert.equal(r.groups.main.n, 1);
    assert.ok(Math.abs(r.groups.main.median - 7) < 1e-6 && Math.abs(r.groups.main.bias - 7) < 1e-6);
    assert.equal(r.groups.all.n, 3, '兩條腿、所有方向');
    assert.equal(r.groups.bent.n, 1);
    assert.equal(r.groups.straight, null, '靠近鏡頭的是彎的那一條');
    assert.equal(compareAll(people, {}).people, 0, '還沒跑的人不算「沒找到人」');
});

test('左右腳認反：AI 說的左腳其實是右腳，看得出來；另一隻腳沒標就不說', () => {
    const [person] = pickPeople(coco([annotation(1)])), half = pickPeople(coco([annotation(2, { keypoints: keypoints({ ...BODY, right_knee: undefined, right_ankle: undefined }) })]))[0];
    assert.deepEqual(comparePerson(person, seen(person)).map(r => r.swapped), Array(5).fill(false));
    const rows = comparePerson(person, seen(person, { swap: true, angles: { LEFT_KNEE: 180, RIGHT_KNEE: 90 } }));
    assert.ok(rows.every(r => r.swapped === true));
    assert.equal(compareAll([person], { 1: seen(person, { swap: true }) }).groups.notSwapped, null);
    assert.ok(comparePerson(half, seen(half)).every(r => r.swapped === null));
});

// 蹲著的人（側面、往右看）：大腿剛好和地面平行、小腿直的，兩個膝蓋都是 90°；右腿（遠的那一側）在畫面上往右一點
const SQUAT = { left_shoulder: [130, 100], right_shoulder: [140, 100], left_hip: [100, 200], left_knee: [180, 200], left_ankle: [180, 280], right_hip: [120, 200], right_knee: [200, 200], right_ankle: [200, 280] };
const squatting = (id, more = {}, body = SQUAT, hide = []) => annotation(id, { keypoints: keypoints(body, hide), ...more });

test('第二部分挑誰：兩個膝蓋都彎著（50°～120°）、兩條腿都有標；站著的、只標一條腿的不要', () => {
    const list = pickBent(coco([squatting(1), annotation(2), squatting(3, {}, { ...SQUAT, right_ankle: undefined }), squatting(4, {}, SQUAT, ['right_hip', 'right_knee', 'right_ankle']),
        squatting(5, {}, SQUAT, ['left_hip', 'right_knee']), squatting(6, {}, { ...SQUAT, right_ankle: [280, 210] }), squatting(7, {}, SQUAT, ['left_shoulder', 'right_shoulder'])]));
    assert.deepEqual(list.map(p => p.id), [1, 4], '4：遠的那條腿被擋住（有標、看不到）沒關係');
});

test('第二部分怎麼比：左右說反也對到同一條腿；不算的說得出為什麼；大腿離水平幾度用網站自己的算法', () => {
    const [person, half] = pickBent(coco([squatting(1), squatting(2, {}, SQUAT, ['right_hip', 'right_knee', 'right_ankle'])]));
    const look = (more = {}) => seen(person, { angles: { LEFT_KNEE: 95, RIGHT_KNEE: 95 }, ...more });
    const same = compareBent(person, look());
    assert.ok(Math.abs(same.knee - 5) < 1e-6 && Math.abs(same.thigh) < 1e-6, JSON.stringify(same));
    // AI 把遠的那條腿叫成左腿：和人工標的右腿比，一樣差 5°
    const flipped = look({ swap: true });
    flipped.points.LEFT_HIP = [120, 200, 1];
    assert.ok(Math.abs(compareBent(person, flipped).knee - 5) < 1e-6);
    // AI 的髖低 20 像素（大腿 80 像素長）：屁股比膝蓋低，大腿離水平 −14°
    const low = look();
    low.points.LEFT_HIP = [100, 220, 1];
    assert.equal(Math.round(compareBent(person, low).thigh), -14);
    assert.equal(compareBent(person, null), 'none');
    assert.equal(compareBent(person, look({ shift: 80 })), 'other');
    assert.equal(compareBent(person, look({ view: 'front' })), 'front');
    assert.equal(compareBent(person, look({ angles: { LEFT_KNEE: null } })), 'unseen');
    const far = seen(half, { angles: { LEFT_KNEE: 95 }, swap: true });
    assert.equal(compareBent(half, far), 'hidden', '對到的那條腿人也沒看到');
    const r = compareBentAll([person, half], { 1: look(), 2: null });
    assert.deepEqual([r.people, r.none, r.rows.length, r.knee.n, r.thigh.n], [2, 1, 1, 1, 1]);
    assert.match(reportLines([], [], [{ key: 'lite', result: r }]).join('\n'), /2 個人；不算的：AI 沒找到人 1、.*\n\n.*\n.*\n\| 膝蓋 \| 1 \| 5\.0° /);
});

test('差幾度的統計：中位數、平均、九成、10° 以內、固定偏哪邊；沒有資料是 null', () => {
    assert.equal(summary([]), null);
    const s = summary([-1, 2, -3, 4, 50]);
    assert.deepEqual([s.n, s.median, s.mean, s.p90, s.within10, s.bias], [5, 3, 12, 50, 0.8, 2]);
});

test('人工標註自己的誤差：每次算一樣；人在照片裡佔得越大（面積大、腿一樣長）差越多；用的是 COCO 官方的數字', () => {
    const [a, b] = pickPeople(coco([annotation(1), annotation(2, { area: 36000 })]));
    const rows = id => [{ id, side: 'left' }], many = (id, of) => labelNoise([a, b], rows(id), of, 400);
    assert.deepEqual(labelNoise([a, b], rows(1)), labelNoise([a, b], rows(1)));
    assert.ok(many(2).median > many(1).median * 1.5);
    assert.ok(many(1, thighOf).median < many(1).median, '大腿只看兩個點，膝蓋要看三個點，誤差比較大');
    assert.deepEqual(SIGMA, { hip: 0.107, knee: 0.087, ankle: 0.089 });
});

test('整個跑一次：挑人 → 讀 AI 看到的（分兩份的合起來）→ 報告；用法不對說怎麼用', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'coco-')), log = console.log, error = console.error, said = [];
    console.log = t => said.push(t);
    console.error = t => said.push(t);
    try {
        await writeFile(join(dir, 'labels.json'), JSON.stringify(coco([1, 2, 3].map(id => annotation(id)))));
        await main(['pick', join(dir, 'labels.json'), '--out', join(dir, 'people.json')]);
        assert.equal(said.pop(), '挑了 3 個人、1 張照片');
        const people = JSON.parse(await readFile(join(dir, 'people.json'), 'utf8'));
        await writeFile(join(dir, 'seen-lite-0.json'), JSON.stringify({ 1: seen(people[0], { angles: { LEFT_KNEE: 95 } }), 2: null }));
        await writeFile(join(dir, 'seen-lite-1.json'), JSON.stringify({ 3: seen(people[2], { angles: { LEFT_KNEE: 88 } }) }));
        await writeFile(join(dir, 'seen-constructor.json'), '{}');
        await writeFile(join(dir, 'labels.json'), JSON.stringify(coco([squatting(7), annotation(8)])));
        await main(['bent', join(dir, 'labels.json'), '--out', join(dir, 'bent.json')]);
        assert.equal(said.pop(), '挑了 1 個人、1 張照片');
        await writeFile(join(dir, 'bent-lite-0.json'), JSON.stringify({ 7: seen(pickBent(coco([squatting(7)]))[0], { angles: { LEFT_KNEE: 93 } }) }));
        await main([dir, '--out', join(dir, 'report.md')]);
        const text = await readFile(join(dir, 'report.md'), 'utf8');
        assert.match(text, /## MediaPipe lite\n\nAI 沒找到人 1 個、找到旁邊的人 0 個/);
        assert.match(text, /（主要） \| 2 \| 5\.0° \| 3\.5° \| 5\.0° \| 100% \| \+5\.0° \|/);
        assert.match(text, /人工標註自己差幾度/);
        assert.match(text, /## 第二部分：兩個膝蓋都彎著的人，MediaPipe lite\n\n1 個人/);
        assert.match(text, /同樣這些腿，一個人標的：膝蓋中位數差 [\d.]+°、平均 [\d.]+°；大腿中位數差 [\d.]+°/);
        assert.doesNotMatch(text, /constructor|undefined|NaN/);
        for (const bad of [[], ['pick', 'x'], ['bent'], [dir, '--out'], [dir, 'y']]) {
            await main(bad);
            assert.match(said.pop(), /^用法：/);
        }
        assert.equal(process.exitCode, 1);
        process.exitCode = 0;
    } finally {
        console.log = log;
        console.error = error;
        await rm(dir, { recursive: true });
    }
    assert.ok(reportLines([], []).length > 0);
});

test('總表、報告素材、研究成果頁上的數字，和 angle-accuracy.md 一樣（改了一邊忘了另一邊會被抓到）', async () => {
    const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8'), main = await read('docs/angle-accuracy.md');
    const row = start => { const line = main.split('\n').find(l => l.startsWith(start)); assert.ok(line, start); const [, , n, median, mean] = line.split('|').map(x => x.trim()); return { n, median, mean }; };
    const all = row('| 膝蓋：所有方向、兩條腿 '), near = row('| **膝蓋：靠近鏡頭那一側'), knee = row('| lite：膝蓋 '), thigh = row('| **lite：大腿離水平幾度');
    const [table, report, page] = await Promise.all(['docs/public-data.md', 'docs/final-report.md', 'results.html'].map(read));
    for (const [r, unit] of [[all, '條'], [near, '條'], [knee, '人'], [thigh, '人']]) assert.ok(table.includes(`| ${r.n} ${unit} | ${r.median} 以內 | ${r.mean} |`), '總表 ' + JSON.stringify(r));
    for (const r of [all, thigh]) assert.ok(report.includes(r.n + ' ') && report.includes(`一半差在 ${r.median} 以內，平均差 ${r.mean}`), '報告素材 ' + JSON.stringify(r));
    for (const r of [all, near, thigh]) assert.ok(new RegExp(`${r.n} (條腿|個人)[^<]*：一半差在 ${r.median} 以內，平均 ${r.mean}`).test(page), '研究成果頁 ' + JSON.stringify(r));
});
