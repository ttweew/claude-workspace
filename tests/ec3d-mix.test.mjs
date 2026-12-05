// EC3D 混進網站的 AI 會不會變好（12/5，tools/ec3d-mix.mjs）：只用自己做的火柴人和手寫的資料表，不用 EC3D 的真資料
import test from 'node:test';
import assert from 'node:assert/strict';
import { OURS, oursRows, leanSequence, UPPER, VARIANTS, compareMix, mixLines } from '../tools/ec3d-mix.mjs';
import { BODY25 as B, restore } from '../tools/ec3d-convert.mjs';
import { squat } from './ec3d-fixtures.mjs';

const leanOf = f => Math.atan2(f[B.neck][1] - f[B.mHip][1], f[B.neck][2] - f[B.mHip][2]) * 180 / Math.PI;

test('EC3D 混進 AI：做出來的前傾：上半身繞髖部多轉 30°，還原地板之後前傾剛好多 30°，腿一點都沒動', () => {
    const s = squat({ leanDeg: 20 });
    const seq = { exercise: 'SQUAT', subject: 'S1', label: 1, rep: 1, frames: s.frames };
    const before = restore(seq.frames, 'SQUAT'), after = restore(leanSequence(seq, 30).frames, 'SQUAT');
    after.forEach((f, i) => {
        assert.ok(Math.abs(leanOf(f) - leanOf(before[i]) - 30) < 1e-6, '第 ' + i + ' 格');
        for (const j of [B.lHip, B.lKn, B.lAn, B.lHeel, B.lBig, B.rKn, B.rBig]) assert.deepEqual(f[j], before[i][j]);
    });
    assert.ok(UPPER.includes(B.neck) && !UPPER.includes(B.mHip) && !UPPER.includes(B.lKn));
    assert.equal(leanSequence(seq, 30).label, 1, '其他欄位不變');
});

test('EC3D 混進 AI：照我們的標準挑標籤（不用 EC3D 的「正確」棒式、「不夠低」、網站沒有的規則），剛好數到一下的段才放', () => {
    const it = { errors: [], features: {} };
    const r = (exercise, label, items, subject = 'E1', workout = { SQUAT: 'squat', Lunges: 'lunge', Plank: 'plank' }[exercise]) =>
        ({ exercise, workout, label, subject, rep: 1, items });
    const results = [r('SQUAT', 1, [it]), r('SQUAT', 2, [it]), r('SQUAT', 4, [it]), r('Lunges', 1, [it]), r('Lunges', 4, [it]),
        r('Lunges', 6, [it, it]), r('Lunges', 6, []), r('Plank', 1, [it]), r('Plank', 7, [it]), r('Plank', 8, [it], 'E2')];
    const rows = oursRows(results);
    assert.deepEqual(rows.map(x => [x.workout, x.condition, x.subject]), [['squat', 'good', 'E1'], ['lunge', 'good', 'E1'], ['plank', 'sag', 'E1'], ['plank', 'pike', 'E2']]);
    assert.deepEqual([...OURS.get('Plank').keys()], [7, 8]);
    const lean = oursRows([r('SQUAT', 1, [it])], () => 'lean', 'lean');
    assert.deepEqual(lean.map(x => [x.condition, x.file]), [['lean', 'ec3d_E1_SQUAT_1_1_lean']]);
});

test('EC3D 混進 AI：四種訓練法各拿哪些資料（只有火柴人、混在一起、有真人例子的種類只用真人、只用 EC3D）', () => {
    const row = (workout, condition, who) => ({ workout, condition, who });
    const syn = [row('lunge', 'good', 'syn'), row('lunge', 'lean', 'syn'), row('lunge', 'knee', 'syn'), row('squat', 'good', 'syn')];
    const real = [row('lunge', 'good', 'real'), row('lunge', 'knee', 'real'), row('plank', 'sag', 'real')];
    const take = id => VARIANTS.find(v => v.id === id).rows('lunge', syn, real).map(x => x.who + ':' + x.condition);
    assert.deepEqual(VARIANTS.map(v => v.id), ['synthetic', 'mix', 'realFirst', 'realOnly']);
    assert.deepEqual(take('synthetic'), ['syn:good', 'syn:lean', 'syn:knee']);
    assert.deepEqual(take('mix'), ['syn:good', 'syn:lean', 'syn:knee', 'real:good', 'real:knee']);
    assert.deepEqual(take('realFirst'), ['syn:lean', 'real:good', 'real:knee']);
    assert.deepEqual(take('realOnly'), ['real:good', 'real:knee']);
    assert.deepEqual(VARIANTS.find(v => v.id === 'realOnly').rows('squat', syn, real), [], '沒有真人資料的動作：只用 EC3D 時沒得學');
});

// 弓箭步的資料表：每個人本來的前膝位置不一樣（off），故意超過腳尖的多 20%；規則照網站的門檻（10%）判
function lungeRows(subjects, offs, n = 4) {
    const out = [];
    subjects.forEach((subject, si) => {
        for (const condition of ['good', 'knee']) {
            for (let i = 0; i < n; i++) {
                const knee = offs[si] + (condition === 'knee' ? 10 : -10) + i;
                out.push({ file: 'f_' + subject, subject, workout: 'lunge', condition, n: i + 1,
                    features: { min: 90, seconds: 2, similarity: 90, sway: 5, lean: 5, knee }, ruleErrors: knee > 10 ? ['knee'] : [] });
            }
        }
    });
    return out;
}

test('EC3D 混進 AI：每次留一位真人當測試；只有火柴人的訓練法不看真人資料；給人看的表每一種一列、最後是規則', () => {
    const synTrain = lungeRows(['A', 'B'], [-4, 4]), synTest = lungeRows(['C'], [0]);
    const real = lungeRows(['E1', 'E2', 'E3'], [-12, 0, 12]);
    const lean = real.filter(r => r.condition === 'good').map(r => ({ ...r, condition: 'lean', features: { ...r.features, lean: 45 }, ruleErrors: ['lean'] }));
    const out = compareMix({ synTrain, synTest, real, lean });
    assert.deepEqual(out.map(r => r.variant.id), ['synthetic', 'mix', 'realFirst', 'realOnly']);
    for (const r of out) {
        assert.equal(r.real.lunge.ai.n, real.length, '每一下真人都被沒看過他的模型猜過一次');
        assert.equal(r.lean.lunge.ai.n, lean.length);
        assert.equal(r.synthetic.lunge.ai.n, synTest.length);
        assert.deepEqual([r.real.lunge.rules.kind, r.real.lunge.rules.n], [out[0].real.lunge.rules.kind, real.length], '規則每一種都一樣');
    }
    // 真人的答案全部換掉：只有火柴人的訓練法成績不變（它沒看真人資料）
    const flipped = real.map(r => ({ ...r, condition: r.condition === 'good' ? 'knee' : 'good' }));
    const again = compareMix({ synTrain, synTest, real: flipped, lean })[0];
    assert.equal(again.lean.lunge.ai.kind, out[0].lean.lunge.ai.kind);
    assert.equal(again.synthetic.lunge.ai.kind, out[0].synthetic.lunge.ai.kind);
    const lines = mixLines(out);
    assert.equal(lines[0], '# EC3D 混進網站的 AI 會不會變好');
    assert.equal(lines.filter(l => l.startsWith('| ') && !l.startsWith('| 訓練法') && !l.startsWith('|---')).length, 5);
    assert.ok(lines.some(l => l.startsWith('| 規則（不用訓練） | — | ')));
    assert.ok(lines.some(l => l.startsWith('- 只有火柴人（網站現在的）：弓箭步 ')));
});
