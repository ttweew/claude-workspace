// 運動中和重播要一模一樣（12/24）：GitHub 上的測試偶爾沒過，才發現同一下運動中寫「AI：做對（76%）」、重播寫 79%
//   原因：剛好在四捨五入邊上的數字。1.85 秒，運動中算出 1.8499999（寫 1.8 秒）、重播算出 1.85（寫 1.9 秒）；
//   模型給的點有很多位小數，檔案只存 5 位，角度、晃動也偶爾差 0.1
//   照真的手機的樣子模擬 300 組深蹲：修之前 5 組的 AI 把握不一樣（最多差 6%），修之後每一個數字都一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { PoseRecorder, recordedTime, recordedPoints } from '../js/data/recorder.js';
import { parseRecording, analyzeRecording } from '../js/data/replay-core.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { repSeconds } from '../js/analysis/reps.js';
import { itemFeatures } from '../js/analysis/features.js';
import { aiJudge } from '../js/analysis/ai-judge.js';
import { film, hump, PHONES, squat } from './person.mjs';

test('一下幾秒：開始、結束的時間差一點點小數誤差，算出來一樣', () => {
    // 同一下 1.85 秒：運動中從開網頁算起、重播從開始錄製算起
    const live = { start: 6312.7 / 1000, end: 8162.7 / 1000 }, replay = { start: 1234.5 / 1000, end: 3084.5 / 1000 };
    assert.notEqual(live.end - live.start, replay.end - replay.start, '直接相減就是不一樣（這就是問題）');
    assert.equal(repSeconds(live), 1.85);
    assert.equal(repSeconds(replay), 1.85);
});

test('時間取到 1/4 毫秒：往前取、兩格相減和檔案裡的一模一樣；點取到檔案的小數位數，再取一次不會變', () => {
    const start = recordedTime(48213.299999952316);
    for (let i = 0; i < 2000; i++) {
        const raw = 48213.299999952316 + i * 33.37 + Math.sin(i) * 5, now = recordedTime(raw);
        assert.ok(now <= raw && raw - now < 0.25);
        assert.equal(Math.round((now - start) * 100) / 100, now - start);
    }
    const p = { x: 0.123456789, y: 0.98765432, z: -0.3333333, visibility: 0.49961, name: '其他欄位留著' };
    const [q] = recordedPoints([p]);
    assert.deepEqual(q, { x: 0.12346, y: 0.98765, z: -0.33333, visibility: 0.5, name: '其他欄位留著' });
    assert.deepEqual(recordedPoints([q]), [q]);
    assert.equal(recordedPoints(null), null);
});

// 照首頁的做法：鏡頭開了一下才開始錄、時間是 performance.now()、每一格晚一點早一點、點是 32 位元的小數
const pick = item => {
    const ai = aiJudge('squat', item);
    return { ...itemFeatures('squat', item), n: item.n, depth: item.depth, level: Math.round(item.level), errors: item.errors, peaks: item.peaks, seconds: repSeconds(item), ai: ai && [ai.label, ai.confidence, ai.score] };
};
const still = sec => [sec, () => ({ pose: squat(), x: 0, z: 2.6, yaw: 0 })];
const rep = (low, sec) => [[sec, u => ({ pose: squat({ knee: 174 - low * hump(u) }), x: 0, z: 2.6, yaw: 0 })], still(0.5)];

test('一組深蹲：運動中的每一下和同一份錄製檔重播出來的，每一個數字都一樣', async () => {
    let seed = 20261224;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const { frames } = film([still(2.5), ...[112, 104, 90, 110].flatMap(low => rep(low, 1.6 + rnd())), still(1)], PHONES.桌上, { workout: 'squat' });
    let judged = 0;
    for (let k = 0; k < 6; k++) {
        const pipeline = new PosePipeline(), tracker = new WorkoutTracker('squat'), recorder = new PoseRecorder();
        const zero = 1500 + rnd() * 90000, from = 300 + rnd() * 1000;
        for (const f of frames) {
            const now = recordedTime(zero + f.t + (rnd() - 0.5) * 12);
            if (f.t >= from && !recorder.recording) recorder.start({ workout: 'squat', videoWidth: 480, videoHeight: 640, calibration: tracker.baseline });
            const raw = recordedPoints(f.landmarks && f.landmarks.map(([x, y, z = 0, visibility = 0.99]) => ({ x: Math.fround(x + rnd() * 1e-4), y: Math.fround(y + rnd() * 1e-4), z: Math.fround(z), visibility: Math.fround(visibility - rnd() * 0.01) })));
            const pose = pipeline.process(raw, now, 480, 640), tracked = tracker.update(pose, now);
            if (tracked.calibrated) recorder.calibrated(tracked.calibrated, now);
            recorder.add(now, raw, null, pose ? pose.landmarks : null, null);
        }
        const file = JSON.stringify({ format: 'ai-sport-pose', version: 1, meta: recorder.meta, frames: recorder.exportFrames() });
        const again = await analyzeRecording(parseRecording(file), 480, 640, { workout: 'squat' });
        assert.equal(tracker.items.length, 4);
        assert.deepEqual(again.reps.map(pick), tracker.items.map(pick), '第 ' + (k + 1) + ' 組');
        // 還沒四捨五入的角度也要一樣（差不到百萬分之一度）：點沒有先取到檔案的位數時會差千分之幾度，剛好在邊上就寫出不同的數字
        again.reps.forEach((r, i) => assert.ok(Math.abs(r.min - tracker.items[i].min) < 1e-6 && Math.abs(r.level - tracker.items[i].level) < 1e-6, r.min + ' ' + tracker.items[i].min));
        judged += tracker.items.length;
    }
    assert.equal(judged, 24);
});
