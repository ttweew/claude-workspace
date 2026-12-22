// 正面也數的試算（tools/hip-count.mjs，12/9）：只用手寫的高度、手做的點
import test from 'node:test';
import assert from 'node:assert/strict';
import { HIP_RULES, hipHeights, hipCount } from '../tools/hip-count.mjs';

// 只放屁股（23、24）和腳踝（27、28）的一格；vis：屁股的可信度
const hipFrame = (hipY, ankleY, vis = 1) => {
    const raw = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
    raw[23] = { x: 0.45, y: hipY, z: 0, visibility: vis };
    raw[24] = { x: 0.55, y: hipY + 0.02, z: 0, visibility: 1 };
    raw[27] = { x: 0.45, y: ankleY, z: 0, visibility: 1 };
    raw[28] = { x: 0.55, y: ankleY, z: 0, visibility: 1 };
    return { t: 0, raw };
};

test('正面也數的試算（12/9）：屁股離腳踝多高；四個點都要看得到；站直當 1，低於門檻算蹲下、回到門檻以上算一下', () => {
    const round = h => h.map(v => (v === null ? null : Math.round(v * 1000) / 1000));
    assert.deepEqual(round(hipHeights([hipFrame(0.5, 0.9), { t: 0, raw: null }, hipFrame(0.5, 0.9, 0.6), hipFrame(0.5, NaN)])), [0.39, null, null, null],
        '兩邊平均；可信度不到 0.65、點不在都不算');
    assert.deepEqual(Object.fromEntries(Object.entries(HIP_RULES).map(([k, r]) => [k, [r.down, r.up]])), { squat: [0.75, 0.9], lunge: [0.8, 0.92] },
        '12/9 用 MM-Fit w00～w08 選好的門檻（選完才看其他資料）');

    const stand = n => Array(n).fill(0.4);
    const dip = d => [0.4, 0.37, 0.34, 0.31, d, d, d, d, d, 0.31, 0.34, 0.37];
    const h = [...stand(20), ...dip(0.24), ...stand(10), ...dip(0.24), ...stand(10), ...dip(0.24), ...stand(20)];
    assert.equal(hipCount(h, HIP_RULES.squat), 3);
    assert.equal(hipCount(h.map((v, i) => (i % 7 === 0 ? null : v)), HIP_RULES.squat), 3, '量不到的格子跳過');
    // 只有一格亂跳：前後 5 格平均後不算一下；站直的高度用第 95 百分位，不會被一格拉高
    assert.equal(hipCount([...stand(30), 0.2, ...stand(30)], HIP_RULES.squat), 0, '一格跳到 0.5 倍不算一下');
    // （平均後一格會變成 5 格偏高；一組真的錄影約 600 格，5 格不到 1%。這裡用 196 格，5 格不到 5%）
    const long = [...stand(100), ...h];
    assert.equal(hipCount(long.map((v, i) => (i === 5 ? 0.8 : v)), HIP_RULES.squat), 3, '一格跳到 2 倍高，站直的高度不變');
    // 只蹲到站直的 0.775 倍：弓箭步（0.8）算、深蹲（0.75）不算
    const half = [...stand(20), ...dip(0.31), ...stand(20), ...dip(0.31), ...stand(20)];
    assert.equal(hipCount(half, HIP_RULES.lunge), 2);
    assert.equal(hipCount(half, HIP_RULES.squat), 0);
    // 蹲下後只起來到 0.875 倍（沒到 0.9）又蹲：算一下
    const bounce = [...stand(20), ...dip(0.24), 0.33, 0.35, 0.35, 0.35, 0.35, 0.35, 0.33, ...dip(0.24), ...stand(20)];
    assert.equal(hipCount(bounce, HIP_RULES.squat), 1);
    assert.equal(hipCount([...stand(10), ...dip(0.24), ...stand(7)], HIP_RULES.squat), null, '量得到的格子少於 30 格（1 秒）不數');
    assert.equal(hipCount([...Array(40).fill(-0.1)], HIP_RULES.squat), null, '站直的高度不是正的（例如躺著）不數');
});
