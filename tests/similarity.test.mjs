// 動作相似度（js/analysis/similarity.js）：DTW 對齊、分數、標準曲線
import test from 'node:test';
import assert from 'node:assert/strict';
import { dtw, resample, score, repSimilarity, templateFor, TEMPLATES } from '../js/analysis/similarity.js';

const curve = (min, seconds, top = 168) => {
    const out = [];
    const n = Math.round(seconds * 30);
    for (let i = 0; i <= n; i++) {
        const x = i / n, d = x < 0.5 ? x * 2 : (1 - x) * 2;
        const e = d * d * (3 - 2 * d);
        out.push({ t: i / 30, v: top + (min - top) * e });
    }
    return out;
};

test('DTW：一樣的曲線差 0；快慢不同（時間拉長）幾乎不扣分；幅度不同會扣分', () => {
    const a = resample(curve(85, 2.4));
    assert.equal(dtw(a, a), 0);
    assert.ok(dtw(resample(curve(85, 2.4)), resample(curve(85, 5))) < 3, '快慢不同');
    assert.ok(dtw(resample(curve(85, 2.4)), resample(curve(120, 2.4))) > 6, '蹲得比較淺');
});

test('分數：差 0° 是 100、4° 是 90、40° 以上是 0', () => {
    assert.deepEqual([score(0), score(4), score(60), score(null)], [100, 90, 0, null]);
});

test('標準曲線：深蹲 168° → 85°、伏地挺身 164° → 89°', () => {
    assert.equal(TEMPLATES.squat.length, 40);
    assert.ok(Math.abs(Math.min(...TEMPLATES.squat) - 85) < 1 && Math.abs(TEMPLATES.squat[0] - 168) < 1);
    assert.ok(Math.abs(Math.min(...TEMPLATES.pushup) - 89) < 1);
});

test('每一下的相似度：標準的深蹲 ≥ 90、慢慢蹲也 ≥ 90、只蹲一半明顯比較低；棒式沒有', () => {
    const good = repSimilarity('squat', curve(86, 2.4));
    const slow = repSimilarity('squat', curve(86, 6));
    const half = repSimilarity('squat', curve(125, 2.4));
    assert.ok(good >= 90, 'good ' + good);
    assert.ok(slow >= 90, 'slow ' + slow);
    assert.ok(half < 75 && half < good - 15, 'half ' + half);
    assert.equal(repSimilarity('plank', curve(86, 2.4)), null);
    assert.equal(repSimilarity('squat', curve(86, 0.1)), null, '點太少');
});

test('做得比示範深不扣分（12/23）：深蹲蹲到 45°、伏地挺身手肘彎到 50° 和剛好到位的一樣；沒到位的照樣扣；深但不順的還是扣', () => {
    for (const [id, ok, deep, shallow] of [['squat', 85, 45, 110], ['pushup', 89, 50, 110]]) {
        const at = min => repSimilarity(id, curve(min, 2.4)), base = at(ok);
        assert.ok(at(deep) >= base - 3 && at(deep) >= 90, id + ' 深的 ' + at(deep) + '、剛好的 ' + base);
        assert.ok(at(shallow) <= base - 10, id + ' 太淺的 ' + at(shallow));
        // 只有一格跳到很低（點看錯）：標準曲線不跟著拉下去
        const jump = curve(ok, 2.4).map((s, i, all) => (i === all.length >> 1 ? { ...s, v: 10 } : s));
        assert.ok(at(ok) - repSimilarity(id, jump) <= 8, id + ' 跳一格 ' + repSimilarity(id, jump));
        // 深、但是一路抖：形狀不像，照樣扣
        const shaky = curve(deep, 2.4).map((s, i) => ({ ...s, v: Math.min(170, s.v + (i % 6 < 3 ? 0 : 35)) }));
        assert.ok(repSimilarity(id, shaky) <= base - 10, id + ' 抖的 ' + repSimilarity(id, shaky));
    }
    // 弓箭步照以前的算法（門檻、模型都沒改）
    assert.deepEqual(templateFor('lunge', Infinity, Infinity, 60), TEMPLATES.lunge);
    for (const bad of [NaN, -5, 0, null, undefined]) assert.deepEqual(templateFor('squat', Infinity, Infinity, bad), TEMPLATES.squat, String(bad));
});

test('只比同一段（12/22）：計次的一下從門檻開始、到門檻結束，標準曲線也剪成一樣的頭尾；剪了不會讓蹲得淺的加分', () => {
    const cut = (samples, up) => {
        const a = samples.findIndex(s => s.v < up), b = samples.length - [...samples].reverse().findIndex(s => s.v < up);
        return samples.slice(Math.max(0, a - 1), b + 1);
    };
    const both = min => [repSimilarity('squat', curve(min, 2.4)), repSimilarity('squat', cut(curve(min, 2.4), 150))];
    const [whole, part] = both(86);
    assert.ok(Math.abs(whole - part) <= 3, '標準的：整條 ' + whole + '、從 150° 開始 ' + part);
    // 蹲得淺的：剪掉的是本來就對得上的頭尾，不會加分；越淺越低
    const scores = [100, 115, 130].map(min => {
        const [w, q] = both(min);
        assert.ok(q <= w + 1, '最低 ' + min + '°：整條 ' + w + '、從 150° 開始 ' + q);
        return q;
    });
    assert.ok(part > scores[0] && scores[0] > scores[1] && scores[1] > scores[2], [part, ...scores].join('、'));
    // 沒有剪的話，同一下頭尾各少 18°，會少好幾分
    const s = resample(cut(curve(86, 2.4), 150));
    assert.ok(score(dtw(s, templateFor('squat', 150, 150))) >= score(dtw(s, TEMPLATES.squat)) + 3);
    // 頭尾剪在使用者的角度；最低點一樣
    const t = templateFor('squat', 150, 155);
    assert.ok(t[0] <= 150 && t[0] > 148 && t[39] <= 155 && t[39] > 153, t[0] + '、' + t[39]);
    assert.ok(Math.abs(Math.min(...t) - 85) < 1);
    // 弓箭步不剪（門檻沒改；剪了的話，只用火柴人訓練的弓箭步 AI 會把真人的幾乎都說成做錯）
    assert.deepEqual(templateFor('lunge', 140, 140), TEMPLATES.lunge);
    // 沒有標準曲線的動作（包括 constructor 這種名字）
    for (const id of ['plank', 'constructor', '__proto__', null]) assert.equal(templateFor(id), null, String(id));
});

test('從骨架算起（和鏡頭畫面同一套流程）：示範動畫的標準深蹲、伏地挺身、弓箭步 ≥ 90 分，只做一半的明顯比較低', async () => {
    const { WorkoutTracker } = await import('../js/analysis/tracker.js');
    const { PosePipeline } = await import('../js/skeleton/pipeline.js');
    const { demoLandmarks } = await import('./helpers.mjs');
    for (const id of ['squat', 'pushup', 'lunge']) {
        const pipeline = new PosePipeline();
        const tracker = new WorkoutTracker(id);
        let t = 0;
        const step = d => tracker.update(pipeline.process(demoLandmarks(id, d), t += 33, 640, 480), t);
        for (let i = 0; i < 30; i++) step(0);
        for (const depth of [1, 0.6]) {
            for (let i = 0; i <= 39; i++) step(depth * (i / 39) ** 2 * (3 - 2 * i / 39));
            for (let i = 0; i < 12; i++) step(depth);
            for (let i = 39; i >= 0; i--) step(depth * (i / 39) ** 2 * (3 - 2 * i / 39));
            for (let i = 0; i < 20; i++) step(0);
        }
        const [full, half] = tracker.items.map(r => r.similarity);
        assert.equal(tracker.items.length, 2, id);
        assert.ok(full >= 90, id + ' 標準 ' + full);
        assert.ok(half < full - 10, id + ' 一半 ' + half);
        assert.equal(tracker.items[0].samples, undefined, '曲線算完就不留');
    }
});
