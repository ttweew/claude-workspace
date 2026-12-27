// 實測模式的另外兩種考法（js/data/exams.js，12/24）：提示有沒有用、手機怎麼擺；鏡頭畫面在 tests/browser/exam.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { coachedCode, EXAMS, examHint, examOrder, examSets, examWorkoutNote, isExam, nextCode, PLACE_CM, PLACE_WORKOUTS } from '../js/data/exams.js';
import { conditionOf, conditionsFor, testFileName, testInfo, testMeta } from '../js/data/test-mode.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { datasetRows } from '../js/data/dataset.js';

test('第 2 組給不給提示照代號排好：每 4 個人剛好一半，前面幾個人停下來也差不多', () => {
    const letters = [...'ABCDEFGHIJKL'];
    assert.deepEqual(letters.map(coachedCode), [true, false, false, true, true, false, false, true, true, false, false, true]);
    for (let n = 1; n <= letters.length; n++) {
        const yes = letters.slice(0, n).filter(coachedCode).length;
        assert.ok(Math.abs(yes - (n - yes)) <= 1, n + ' 個人：' + yes);
    }
    // 不是一個字母的代號也排得出來，同一個代號每次一樣
    for (const code of ['B2', '7', 'TEST01']) assert.equal(coachedCode(code), coachedCode(code));
    assert.equal(typeof coachedCode('B2'), 'boolean');
});

test('提示有沒有用：只做深蹲，三組各 10 下；第 1、3 組都不提示，第 2 組照代號', () => {
    assert.deepEqual(conditionsFor('squat', 'trial', 'A').map(c => [c.id, c.name, c.amount, c.coach]),
        [['try1', '第 1 組（不提示）', 10, false], ['try2', '第 2 組（有提示）', 10, true], ['try3', '第 3 組（不提示）', 10, false]]);
    assert.deepEqual(conditionsFor('squat', 'trial', 'b').map(c => c.name), ['第 1 組（不提示）', '第 2 組（不提示）', '第 3 組（不提示）']);
    for (const w of ['pushup', 'lunge', 'plank', 'free', 'constructor']) assert.deepEqual(conditionsFor(w, 'trial', 'A'), [], w);
    assert.match(examWorkoutNote('trial', 'lunge'), /換成深蹲/);
    assert.equal(examWorkoutNote('trial', 'squat') + examWorkoutNote('basic', 'lunge'), '');
    assert.match(examHint('trial', 'A'), /受測者 A 第 2 組有提示/);
    assert.match(examHint('trial', 'B'), /受測者 B 第 2 組也不提示（對照）/);
});

test('手機怎麼擺：深蹲、伏地挺身各 12 種（三個方向 × 四種距離），每種 5 下；代號不會和別的組撞到', () => {
    for (const w of PLACE_WORKOUTS) {
        const sets = conditionsFor(w, 'place');
        assert.equal(sets.length, 12);
        assert.deepEqual(sets.slice(0, 5).map(c => c.name), ['側面 0.9 公尺', '側面 1.8 公尺', '側面 2 公尺', '側面 3.6 公尺', '斜 45° 0.9 公尺']);
        assert.ok(sets.every(c => c.amount === 5 && PLACE_CM.includes(c.cm)));
        const ids = [...conditionsFor(w), ...conditionsFor(w, 'trial'), ...sets].map(c => c.id);
        assert.equal(new Set(ids).size, ids.length, ids.join());
    }
    assert.deepEqual(conditionsFor('lunge', 'place'), []);
    assert.match(examWorkoutNote('place', 'plank'), /先換動作/);
});

test('做到累（12/27）：伏地挺身、深蹲各一組，沒有應該幾下；檔案記得是哪一種，不當成 AI 的資料', () => {
    for (const w of ['pushup', 'squat']) {
        const [c, ...more] = conditionsFor(w, 'tired');
        assert.deepEqual([c.id, c.name, c.amount, c.exam, more.length], ['tired', '做到做不動', null, 'tired', 0]);
        assert.equal(examWorkoutNote('tired', w), '');
        const meta = { workout: w, startedAt: '2027-01-03T01:00:00.000Z', test: testMeta('a', 'tired', w) }, info = testInfo(meta);
        assert.deepEqual(meta.test, { subject: 'A', condition: 'tired' });
        assert.deepEqual([info.exam, info.subject, info.name, info.amount], ['tired', 'A', '做到做不動', null]);
        assert.match(testFileName(meta), new RegExp('^test_A_' + w + '_tired_'));
        assert.deepEqual(datasetRows(info, [{ errors: [] }]), []);
    }
    for (const w of ['lunge', 'plank']) {
        assert.deepEqual(conditionsFor(w, 'tired'), []);
        assert.match(examWorkoutNote('tired', w), /只做伏地挺身、深蹲/);
        assert.equal(testInfo({ workout: w, test: { subject: 'A', condition: 'tired' } }), null, '沒有這一組的動作：當成一般錄製檔');
    }
    assert.match(examHint('tired', 'A'), /做到撐不起來/);
    const ids = [...conditionsFor('squat'), ...conditionsFor('squat', 'trial'), ...conditionsFor('squat', 'place'), ...conditionsFor('squat', 'tired')].map(c => c.id);
    assert.equal(new Set(ids).size, ids.length);
});

test('錄製檔記得是哪一種考法；被改過的、對不上的當成一般錄製檔', () => {
    const meta = (condition, extra = {}, workout = 'squat') => ({ workout, startedAt: '2026-12-24T01:00:00.000Z', test: { subject: 'D', condition, reps: 10, ...extra } });
    assert.deepEqual(testMeta('d', 'try2', 'squat', true), { subject: 'D', condition: 'try2', reps: 10, coach: true });
    assert.deepEqual(testMeta('B', 'try2', 'squat', false), { subject: 'B', condition: 'try2', reps: 10 });
    assert.deepEqual(testInfo(meta('try2', { coach: true })), { subject: 'D', workout: 'squat', condition: 'try2', name: '第 2 組（有提示）', amount: 10, unit: '下', exam: 'trial', trial: 2, coach: true });
    // 有沒有提示照錄的時候記的，不是現在照代號算的（以後排法改了，舊檔案也不會變）；第 1、3 組寫了 coach 也不算
    assert.equal(testInfo(meta('try2')).coach, false);
    assert.equal(testInfo(meta('try2', { coach: 'yes' })).coach, false);
    assert.equal(testInfo(meta('try1', { coach: true })).coach, false);
    assert.deepEqual(testInfo(meta('diag200', {}, 'pushup')), { subject: 'D', workout: 'pushup', condition: 'diag200', name: '斜 45° 2 公尺', amount: 5, unit: '下', exam: 'place', angle: 'diag', cm: 200 });
    assert.equal(testInfo(meta('try2', {}, 'pushup')), null, '伏地挺身沒有這種考法');
    assert.equal(testInfo(meta('side90', {}, 'lunge')), null);
    for (const bad of ['try4', 'side100', 'constructor', '__proto__', '']) assert.equal(testInfo(meta(bad)), null, bad);
    // 檔名只有英文、數字、底線
    for (const w of Object.keys(WORKOUTS)) for (const exam of ['trial', 'place']) for (const c of conditionsFor(w, exam, 'D')) {
        assert.match(testFileName({ workout: w, startedAt: meta().startedAt, test: testMeta('D', c.id, w, c.coach) }), /^test_D_[a-z]+_[a-z]+\d+_\d{8}_\d{6}$/);
    }
});

test('小工具：考法比對清單、報表排順序、下一位的代號、不放進 AI 的資料', () => {
    assert.deepEqual(Object.keys(EXAMS).map(isExam), [true, true, true, true]);
    for (const bad of ['constructor', '', null, undefined, 1, {}]) {
        assert.equal(isExam(bad), false);
        assert.deepEqual(examSets(bad, 'squat'), []);
    }
    const order = [...conditionsFor('squat', 'trial', 'A'), ...conditionsFor('squat', 'place'), ...conditionsFor('squat', 'tired')].map(c => examOrder({ ...c, condition: c.id }));
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
    assert.equal(examOrder({ condition: 'good' }), 0);
    assert.deepEqual(['A', 'Y', 'Z', 'B2', '7'].map(nextCode), ['B', 'Z', '', '', '']);
    assert.deepEqual(datasetRows({ ...conditionOf('squat', 'try1'), subject: 'A', workout: 'squat' }, [{ errors: [] }]), []);
});
