// EC3D 工具（12/5，tools/ec3d-convert.mjs、tools/ec3d.mjs）：用自己做的 3D 火柴人（tests/ec3d-fixtures.mjs），不用 EC3D 的真資料
import test from 'node:test';
import assert from 'node:assert/strict';
import { BODY25 as B, checkSequence, restore, sideView, toRecording, frontFoot, LABELS, EXERCISES, WORKOUT_OF, VIEW, PAD_S } from '../tools/ec3d-convert.mjs';
import { analyzeAll, subjectCodes, countRows, labelRows, metricRows, depthRows, shippedRows, trainingRows, reportLines } from '../tools/ec3d.mjs';
import { analyzeRecording } from '../js/data/replay-core.js';
import { hipSag, errorRule } from '../js/analysis/form.js';
import { squat, lunge, plank, sequence, LEN } from './ec3d-fixtures.mjs';

const deg = r => r * 180 / Math.PI;
// 上身前傾幾度：脖子 − 髖部中心，和正上方差幾度（往前是正的）
const leanOf = f => deg(Math.atan2(f[B.neck][1] - f[B.mHip][1], f[B.neck][2] - f[B.mHip][2]));
// BODY_25 左右對調（鏡像用）
const MIRROR = Object.keys(B).map(k => B[k.replace(/^l(?=[A-Z])/, 'R').replace(/^r(?=[A-Z])/, 'l').replace(/^R(?=[A-Z])/, 'r')] ?? B[k]);
const run = async (seq, opts) => (await analyzeRecording(toRecording(seq, opts), VIEW.width, VIEW.height, { workout: WORKOUT_OF.get(seq.exercise) })).reps;

test('EC3D 轉檔：作者把每一格的脊椎轉正、髖部放原點，深蹲還原得回地板、上身前傾，腳跟不會往上飄', () => {
    const s = squat({ leanDeg: 30 });
    // 作者的樣子：脊椎朝正上方，看不出前傾；髖部在原點，蹲下去時腳往上跑（直接拍成側面，網站以為腳跟離地）
    assert.ok(s.frames.every(f => Math.abs(f[B.neck][1]) < 1e-9 && Math.abs(f[B.mHip][2]) < 1e-9));
    const heelRise = Math.max(...s.frames.map(f => f[B.lHeel][2])) - Math.min(...s.frames.map(f => f[B.lHeel][2]));
    assert.ok(heelRise > 0.1, '作者的樣子腳跟高度差 ' + heelRise);
    const r = restore(s.frames, 'SQUAT');
    r.forEach((f, i) => {
        // 最低的著地點在高度 0；腳跟一直是腳掌平放時的高度（不會往上飄）；兩腳腳尖中間釘在 0
        assert.ok(Math.abs(Math.min(f[B.lHeel][2], f[B.rHeel][2], f[B.lBig][2], f[B.rBig][2])) < 1e-9);
        assert.ok(Math.abs(f[B.lHeel][2] - LEN.heelUp) < 0.003, '第 ' + i + ' 格腳跟高 ' + f[B.lHeel][2]);
        assert.ok(Math.abs((f[B.lBig][1] + f[B.rBig][1]) / 2) < 1e-9);
        // 上身前傾和真的一樣（前後 ±3 格平均，差不到 1.5°）
        assert.ok(Math.abs(leanOf(f) - s.lean[i]) < 1.5, '第 ' + i + ' 格前傾 ' + leanOf(f).toFixed(1) + '°，真的 ' + s.lean[i].toFixed(1) + '°');
    });
});

test('EC3D 轉檔：弓箭步找得到跨出去的腳，用兩腳腳尖還原地板；前傾、前膝超過腳尖多少和真的一樣，後腳尖釘在原地', () => {
    const s = lunge({ hipAt: [0.18, 0.12], leanDeg: 15 });
    assert.equal(frontFoot(s.frames), 'L');
    // 右腳往前跨：鏡像一下，前腳是右腳
    assert.equal(frontFoot(s.frames.map(f => { const m = f.map(p => [-p[0], p[1], p[2]]); return m.map((_, j) => m[MIRROR[j]]); })), 'R');
    const r = restore(s.frames, 'Lunges');
    const mid = s.world.length >> 1;
    assert.ok(Math.abs(leanOf(r[mid]) - 15) < 1.5, '最低點前傾 ' + leanOf(r[mid]).toFixed(1) + '°');
    // 前膝超過腳尖多少（前後方向）：還原的和真的世界一樣
    const past = f => f[B.lKn][1] - f[B.lBig][1];
    assert.ok(past(s.world[mid]) > 0.02, '測試資料的前膝要超過腳尖');
    assert.ok(Math.abs(past(r[mid]) - past(s.world[mid])) < 0.004);
    r.forEach(f => assert.ok(Math.abs(f[B.rBig][1]) < 1e-9));
});

test('EC3D 轉檔：棒式用腳尖到手腕的連線轉平，身體在地板上、頭朝前；髖部凹下去多少不變', () => {
    for (const sag of [0, 0.1, -0.15]) {
        const s = plank({ sag });
        const r = restore(s.frames, 'Plank');
        for (const f of r) {
            assert.ok(f[B.nose][1] > f[B.lAn][1] + 0.3, '頭在腳的前面');
            assert.ok(f[B.neck][2] > 0.15 && f[B.mHip][2] > 0.05, '身體在地板上面');
            assert.ok(Math.abs(Math.min(f[B.lBig][2], f[B.lWr][2])) < 1e-9);
        }
        // 拍成側面，網站的 hipSag 量到的和做的時候一樣
        const v = sideView(r);
        const pose = { landmarks: v[10], width: VIEW.width, height: VIEW.height };
        assert.ok(Math.abs(hipSag(pose, 'LEFT') - sag) < 0.01, 'sag ' + sag + ' 量到 ' + hipSag(pose, 'LEFT'));
    }
});

test('EC3D 側面拍：人面向畫面右邊、地板在畫面 90% 高；mirror 面向左邊、上下一樣', () => {
    const r = restore(squat().frames, 'SQUAT');
    const v = sideView(r), m = sideView(r, { mirror: true });
    const f = v[0], g = m[0];
    // MediaPipe 的編號：0 鼻子、23 左髖、31 左腳尖、29 左腳跟
    assert.ok(f[0].x > f[23].x && f[31].x > f[29].x, '面向右邊');
    assert.ok(g[0].x < g[23].x && g[31].x < g[29].x, 'mirror 面向左邊');
    assert.ok(Math.abs(f[31].y - VIEW.floor) < 1e-9);
    v.forEach((fr, i) => fr.forEach((p, j) => {
        assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1 && p.visibility === 0.99);
        assert.ok(Math.abs(p.y - m[i][j].y) < 1e-12 && Math.abs((p.x - 0.5) + (m[i][j].x - 0.5)) < 1e-12);
    }));
    // 錄製檔：前後各補 PAD_S 秒，時間從 0 開始、每格 1/30 秒
    const rec = toRecording(sequence('SQUAT', 1, squat({ n: 40 }).frames));
    assert.equal(rec.frames.length, 40 + 2 * Math.round(PAD_S * 30));
    assert.deepEqual([rec.frames[0].t, rec.frames[1].t, rec.frames[3].t], [0, 33, 100]);
    assert.deepEqual(rec.meta, { workout: 'squat', videoWidth: 640, videoHeight: 480 });
});

test('EC3D 轉好的錄製檔丟進網站的算法：數到 1 下、做對的不誤報，前膝超過腳尖、塌腰、屁股太高、蹲不夠低都抓得到', async () => {
    const one = async (seq, check) => {
        const reps = await run(seq);
        assert.equal(reps.length, 1, seq.exercise + ' ' + seq.label + ' 數到 ' + reps.length + ' 下');
        check(reps[0]);
    };
    await one(sequence('SQUAT', 1, squat().frames), r => { assert.deepEqual(r.errors, []); assert.equal(r.depth, 'good'); });
    await one(sequence('SQUAT', 4, squat({ shankDeg: 25, thighDeg: 45, leanDeg: 15 }).frames), r => assert.notEqual(r.depth, 'good'));
    await one(sequence('Lunges', 1, lunge().frames), r => assert.deepEqual(r.errors, []));
    await one(sequence('Lunges', 6, lunge({ hipAt: [0.18, 0.12] }).frames), r => assert.deepEqual(r.errors, ['knee']));
    await one(sequence('Plank', 1, plank().frames), r => { assert.deepEqual(r.errors, []); assert.ok(r.seconds >= 4); });
    await one(sequence('Plank', 7, plank({ sag: 0.1 }).frames), r => assert.deepEqual(r.errors, ['sag']));
    await one(sequence('Plank', 8, plank({ sag: -0.15 }).frames), r => assert.deepEqual(r.errors, ['pike']));
    // 面向左邊判斷一樣
    assert.deepEqual((await run(sequence('Lunges', 6, lunge({ hipAt: [0.18, 0.12] }).frames), { mirror: true }))[0].errors, ['knee']);
});

test('EC3D 外面來的資料先比對清單：不認得的動作、標籤、受測者名字、形狀不對的都跳過並寫原因', async () => {
    const good = sequence('SQUAT', 1, squat({ n: 20 }).frames);
    assert.equal(checkSequence(good), null);
    const bad = [
        [null, '不是一段資料'],
        [{ ...good, exercise: 'constructor' }, '不認得的動作'],
        [{ ...good, exercise: '__proto__' }, '不認得的動作'],
        [{ ...good, exercise: 'squat' }, '不認得的動作'],
        [{ ...good, label: 6 }, '不認得的標籤'],          // 6 是弓箭步的標籤
        [{ ...good, label: '1' }, '不認得的標籤'],
        [{ ...good, label: 1.5 }, '不認得的標籤'],
        [{ ...good, subject: '<img src=x>' }, '受測者的名字不對'],
        [{ ...good, subject: '' }, '受測者的名字不對'],
        [{ ...good, frames: good.frames.slice(0, 5) }, '格數不對（10～3000 格）'],
        [{ ...good, frames: good.frames.map((f, i) => (i === 3 ? f.slice(0, 24) : f)) }, '每一格要有 25 個點、每個點 3 個數字'],
        [{ ...good, frames: good.frames.map((f, i) => (i === 3 ? f.map((p, j) => (j === 2 ? [p[0], NaN, p[2]] : p)) : f)) }, '每一格要有 25 個點、每個點 3 個數字'],
        [{ ...good, frames: good.frames.map((f, i) => (i === 3 ? f.map((p, j) => (j === 2 ? [p[0], '0.1', p[2]] : p)) : f)) }, '每一格要有 25 個點、每個點 3 個數字'],
        [{ ...good, frames: good.frames.map((f, i) => (i === 3 ? f.map((p, j) => (j === 2 ? [p[0], 1e9, p[2]] : p)) : f)) }, '每一格要有 25 個點、每個點 3 個數字']
    ];
    for (const [seq, why] of bad) assert.equal(checkSequence(seq), why, JSON.stringify(seq && seq.exercise));
    const { results, skipped } = await analyzeAll([good, bad[1][0], bad[7][0]]);
    assert.equal(results.length, 1);
    assert.deepEqual(skipped, [{ index: 1, why: '不認得的動作' }, { index: 2, why: '受測者的名字不對' }]);
    assert.deepEqual((await analyzeAll(null)).results, []);
});

test('EC3D 的標籤表：每個標籤有名字，對到網站的說法（做對或那個動作的錯誤代號）、深度、或寫出為什麼對不上，三選一', () => {
    assert.deepEqual([...LABELS.keys()], EXERCISES);
    for (const [ex, labels] of LABELS) {
        const workout = WORKOUT_OF.get(ex);
        assert.ok(labels.get(1).truth === 'good', ex + ' 的 1 是正確');
        for (const [label, info] of labels) {
            assert.ok(Number.isInteger(label) && info.name);
            assert.equal([info.truth, info.depth, info.why].filter(Boolean).length, 1, ex + ' ' + label);
            if (info.truth && info.truth !== 'good') assert.ok(errorRule(workout, info.truth), ex + ' ' + label + ' 的 ' + info.truth);
        }
    }
});

test('EC3D 報告：數次數、規則判成什麼、四個指標、深度、網站的 AI 模型、用 EC3D 自己訓練（每次留一位當測試）、學習曲線', async () => {
    // 兩位「受測者」：S1、S2 做得有一點不一樣
    const seqs = [];
    for (const [subject, k] of [['S1', 0], ['S2', 1]]) {
        seqs.push(sequence('SQUAT', 1, squat({ leanDeg: 25 + 5 * k }).frames, subject));
        seqs.push(sequence('SQUAT', 4, squat({ shankDeg: 25, thighDeg: 45 + 5 * k, leanDeg: 15 }).frames, subject));
        seqs.push(sequence('SQUAT', 2, squat().frames, subject));
        seqs.push(sequence('Lunges', 1, lunge({ hipAt: [0.08 + 0.01 * k, 0.14] }).frames, subject));
        seqs.push(sequence('Lunges', 6, lunge({ hipAt: [0.18 + 0.01 * k, 0.12] }).frames, subject));
        seqs.push(sequence('Plank', 1, plank({ sag: 0.01 * k }).frames, subject));
        seqs.push(sequence('Plank', 7, plank({ sag: 0.1 + 0.02 * k }).frames, subject));
        seqs.push(sequence('Plank', 8, plank({ sag: -0.15 - 0.02 * k }).frames, subject));
    }
    const all = await analyzeAll(seqs);
    assert.deepEqual([...subjectCodes(seqs)], [['S1', 'E1'], ['S2', 'E2']]);
    assert.deepEqual(countRows(all.results).map(r => [r.exercise, r.n, r.one]), [['SQUAT', 6, 6], ['Lunges', 4, 4], ['Plank', 6, 6]]);
    const knee = labelRows(all.results).find(r => r.exercise === 'Lunges' && r.label === 6);
    assert.deepEqual(knee.subjects, [{ subject: 'E1', hit: 1, n: 1 }, { subject: 'E2', hit: 1, n: 1 }]);
    assert.deepEqual([...knee.errors], [['knee', 2]]);
    const m = new Map(metricRows(all.results).map(r => [r.exercise, r.counts]));
    assert.deepEqual(m.get('SQUAT'), { tp: 0, fn: 0, fp: 0, tn: 2 });
    assert.deepEqual(m.get('Lunges'), { tp: 2, fn: 0, fp: 0, tn: 2 });
    assert.deepEqual(m.get('Plank'), { tp: 4, fn: 0, fp: 0, tn: 2 });
    const depth = depthRows(all.results).find(r => r.exercise === 'SQUAT' && r.label === 4);
    assert.equal(depth.count.good, 0);
    assert.equal(depth.n, 2);
    assert.deepEqual(shippedRows(all.results).map(r => [r.exercise, r.n]), [['SQUAT', 2], ['Lunges', 4], ['Plank', 6]]);
    // 用 EC3D 自己訓練：只放弓箭步、棒式（深蹲只有「正確」對得到，學不到錯誤）
    const rows = trainingRows(all.results);
    assert.deepEqual([...new Set(rows.map(r => r.workout))], ['lunge', 'plank']);
    assert.equal(rows.length, 10);
    assert.ok(rows.every(r => r.file.startsWith('ec3d_' + r.subject + '_')));
    const text = reportLines(all).join('\n');
    for (const heading of ['## 1. 數次數', '## 2. 規則', '### 四個指標', '## 3. 深度', '## 4. AI 模型', '交叉驗證：每次留一位受測者當測試', '## 5. 資料越多越準嗎', '  訓練 1 位（每次平均 5 下，試 2 次）']) assert.ok(text.includes(heading), heading);
    assert.ok(text.includes('| 弓箭步 | 2 | 0 | 0 | 2 | 0 | 100% | 100% | 100% | 100% |'));
    assert.ok(!text.includes('S1') && !text.includes('S2'), '報告只寫代號');
});
