// 學習曲線（12/5，tools/curve.mjs）：照人數、照下數訓練，都拿沒看過的人測；最後一點就是交叉驗證
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { combinations, firstReps, trial, bySubjects, byReps, curveLines } from '../tools/curve.mjs';
import { crossValidate, foldTotals } from '../tools/train.mjs';

// 弓箭步的資料表（js/data/dataset.js 的格式）：每個人本來的前膝位置不一樣（off），故意超過腳尖的多 20%
// 規則照網站的門檻（10%）判；每個人做對、故意各 n 下
function rows({ subjects = ['A', 'B', 'C', 'D'], n = 6 } = {}) {
    const out = [];
    subjects.forEach((subject, si) => {
        const off = [-12, -4, 4, 12][si % 4];
        for (const condition of ['good', 'knee']) {
            for (let i = 0; i < n; i++) {
                const knee = off + (condition === 'knee' ? 10 : -10) + ((i * 7) % 5) - 2;
                out.push({
                    file: 'f_' + subject, subject, workout: 'lunge', condition, conditionName: condition, n: i + 1,
                    features: { min: 90 + i, seconds: 2, similarity: null, sway: null, lean: 5, knee },
                    ruleErrors: knee > 10 ? ['knee'] : [], synthetic: true
                });
            }
        }
    });
    return out;
}

test('學習曲線：從幾個取幾個的每一種組合；每個人每種標記只留前幾下（順序不變）', () => {
    assert.deepEqual(combinations(['A', 'B', 'C'], 2), [['A', 'B'], ['A', 'C'], ['B', 'C']]);
    assert.deepEqual(combinations(['A', 'B', 'C'], 0), [[]]);
    assert.deepEqual(combinations(['A'], 2), []);
    assert.equal(combinations(['A', 'B', 'C', 'D', 'E'], 3).length, 10);
    const r = rows({ subjects: ['A', 'B'], n: 3 });
    const kept = firstReps(r, 2);
    assert.equal(kept.length, 8);
    assert.deepEqual(kept.map(x => x.subject + x.condition + x.n), ['Agood1', 'Agood2', 'Aknee1', 'Aknee2', 'Bgood1', 'Bgood2', 'Bknee1', 'Bknee2']);
    assert.equal(firstReps(r, Infinity).length, r.length);
});

test('學習曲線照人數：1～3 位訓練、每一種組合都試、每一位輪流當測試；規則每一點一樣；最後一點就是交叉驗證', () => {
    const r = rows();
    const points = bySubjects(r);
    assert.deepEqual(points.map(p => [p.k, p.trials, p.rows]), [[1, 12, 12], [2, 12, 24], [3, 4, 36]]);
    for (const p of points) {
        assert.equal(p.ai.n, p.trials * 12, '每一次測一位（12 下）');
        assert.equal(p.rules.kind / p.rules.n, points[0].rules.kind / points[0].rules.n);
    }
    const cv = foldTotals(crossValidate(r))[0];
    assert.deepEqual([points[2].ai.kind, points[2].ai.n], [cv.forest.kind, cv.forest.n]);
    assert.deepEqual([points[2].rules.kind, points[2].rules.n], [cv.rules.kind, cv.rules.n]);
});

test('學習曲線照下數：其他全部的人、每種標記只用前 k 下；超過最多的那一組就停，最後一點就是交叉驗證', () => {
    const r = rows();
    const points = byReps(r, [1, 2, 4, 8, 16]);
    assert.deepEqual(points.map(p => [p.k, p.rows]), [[1, 6], [2, 12], [4, 24], [8, 36]]);
    const cv = foldTotals(crossValidate(r))[0];
    assert.deepEqual([points.at(-1).ai.kind, points.at(-1).ai.n], [cv.forest.kind, cv.forest.n]);
    // 一次只測給它的那幾下；訓練資料沒有這個動作時不算（AI 沒得學，規則也不算，兩邊比同樣的幾下）
    const t = trial(r.filter(x => x.subject !== 'A'), r.filter(x => x.subject === 'A'));
    assert.deepEqual([t.ai.n, t.rules.n], [12, 12]);
    const none = trial(r.filter(x => x.subject !== 'A').map(x => ({ ...x, workout: 'plank' })), r.filter(x => x.subject === 'A'));
    assert.deepEqual([none.ai.n, none.rules.n], [0, 0]);
});

test('學習曲線給人看的幾行；受測者不到 2 位畫不出來', () => {
    const lines = curveLines(rows());
    assert.equal(lines[1], '照人數：');
    assert.match(lines[2], /^ {2}訓練 1 位（每次平均 12 下，試 12 次）：AI 模型 \d+／144（\d+%）、規則 108／144（75%）$/);
    assert.ok(lines.some(l => l.startsWith('照下數（訓練 3 位')));
    assert.ok(lines.some(l => l.startsWith('  每種 8 下（每次平均 36 下）')));
    assert.deepEqual(curveLines(rows({ subjects: ['A'] })), ['受測者不到 2 位，畫不出學習曲線']);
});

test('命令列：tools/train.mjs --synthetic A,B --curve 印出學習曲線（不用 --test）', async () => {
    const tool = fileURLToPath(new URL('../tools/train.mjs', import.meta.url));
    const { stdout } = await promisify(execFile)(process.execPath, [tool, '--synthetic', 'A,B', '--curve'], { timeout: 120000 });
    assert.match(stdout, /合成的/);
    assert.match(stdout, /學習曲線（每次都拿訓練時沒看過的人測；猜對種類）\n照人數：\n {2}訓練 1 位/);
    assert.match(stdout, /照下數（訓練 1 位/);
});
