// 手機左右歪幾度（12/24，路線圖 133）：感測器和身體量的對不對得起來（tools/tilt.mjs），歪了深蹲的大腿真的會差同樣的度數
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { collect, compareTilt } from '../tools/tilt.mjs';
import { makeZip } from '../js/data/zip.js';
import { cameraRoll } from '../js/platform/tilt.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { film, FRAME, PHONES, session } from './person.mjs';

// 模擬的人側面做 3 下深蹲，手機往右倒 roll 度 → 站直時身體量到的、大腿平均幾度
function squats(roll) {
    const { frames } = film(session('squat', { d: 2.8, n: 3, settle: 3 }), { ...PHONES.桌上, roll }), pipe = new PosePipeline(), tracker = new WorkoutTracker('squat');
    for (const f of frames) tracker.update(pipe.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), f.t);
    assert.equal(tracker.items.length, 3, roll + '° 數到 ' + tracker.items.length + ' 下');
    return { tilt: tracker.baseline.tilt, level: tracker.items.reduce((a, r) => a + r.level, 0) / 3 };
}

test('模擬的手機歪 8°：站直時身體量得到、方向和感測器一樣；沒有扣，大腿就差 8° 左右', () => {
    const straight = squats(0), right = squats(8), left = squats(-8);
    assert.ok(Math.abs(right.tilt - straight.tilt - 8) < 1.5, String(right.tilt));
    assert.ok(Math.abs(left.tilt - straight.tilt + 8) < 1.5, String(left.tilt));
    // 前鏡頭、手機頂端往人的右邊倒 8°：畫面裡的人往右倒
    assert.ok(Math.abs(cameraRoll(82, 90, 0, true) - 8) < 0.01);
    for (const x of [right, left]) assert.ok(Math.abs(Math.abs(x.level - straight.level) - 8) < 2, '大腿差 ' + (x.level - straight.level).toFixed(1));
});

test('對不對得起來：方向都一樣才能打開；全部相反、差很多、歪的不夠多各說各的', () => {
    const row = (roll, tilt) => ({ name: 'x', roll, tilt }), verdict = list => compareTilt(list).verdict;
    assert.equal(verdict([row(8, 10), row(-9, -6), row(5, 3), row(-4, -7), row(1, -2)]), 'ok');
    assert.equal(verdict([row(8, -9), row(-9, 7), row(5, -6), row(-4, 3)]), 'flipped');
    assert.equal(verdict([row(8, 10), row(-9, 6), row(5, 3), row(-4, -7)]), 'apart');
    assert.equal(verdict([row(8, 20), row(-9, -20), row(5, 18), row(-4, -7)]), 'apart');
    assert.equal(verdict([row(8, 10), row(9, 6), row(5, 3), row(4, 7)]), 'few', '都往同一邊歪');
    assert.equal(verdict([row(1, 2), row(0, 1), row(null, 5), row(3, null)]), 'few');
    assert.equal(compareTilt([]).rows.length, 0);
});

test('讀錄製檔和 zip；不是錄製檔的跳過、沒有感測器的不算', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tilt-'));
    try {
        const rec = (roll, tilt) => JSON.stringify({ meta: { phone: roll === null ? null : { pitch: 0, roll }, calibration: { knee: 175, tilt } }, frames: [] });
        await writeFile(join(dir, 'a.json'), rec(5, 4));
        await writeFile(join(dir, 'b.json'), rec(null, 4));
        await writeFile(join(dir, 'c.json'), '{壞掉');
        const zip = await makeZip([{ name: 'd.json', blob: new Blob([rec(-6, -5)]) }]);
        await writeFile(join(dir, 'e.zip'), Buffer.from(await (zip instanceof Blob ? zip : new Blob([zip])).arrayBuffer()));
        const list = await collect([dir]);
        assert.deepEqual(list.map(x => [x.name, x.roll, x.tilt]), [['a.json', 5, 4], ['b.json', null, 4], ['d.json', -6, -5]]);
        assert.equal(compareTilt(list).rows.length, 2);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});
