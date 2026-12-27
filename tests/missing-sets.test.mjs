// 實測報表的「還沒錄到的」（js/data/missing-sets.js，12/24）：錄影那天收工前看，漏了馬上補錄
import test from 'node:test';
import assert from 'node:assert/strict';
import { missingLines, missingSets } from '../js/data/missing-sets.js';
import { conditionsFor } from '../js/data/test-mode.js';
import { setResult, WORKOUT_ORDER } from '../js/data/test-report.js';

// 報表的一列：用真的 setResult 做，欄位和報表頁一樣
const row = (subject, workout, c, { n = c.amount, redo = false } = {}) => Object.assign(setResult({ subject, workout, condition: c.id, name: c.name, amount: c.amount, unit: c.unit,
    ...(c.exam ? { exam: c.exam, trial: c.trial, coach: c.coach, angle: c.angle, cm: c.cm } : {}) }, Array.from({ length: n }, (_, i) => ({ n: i + 1, errors: [], seconds: 30 })), workout === 'plank' ? 'hold' : 'reps'), { redo });
const all = (subject, exam = 'basic', moves = WORKOUT_ORDER) => moves.flatMap(w => conditionsFor(w, exam, subject).map(c => row(subject, w, c)));

test('都錄到了：一句都沒有；沒做過的考法不算漏', () => {
    assert.equal(all('A').length, 13, '四個動作一共 13 組，和受測者卡一樣');
    assert.deepEqual(missingLines([...all('A'), ...all('B', 'trial'), ...all('C', 'place', ['pushup']), ...all('A', 'tired', ['pushup']).map(r => ({ ...r, counted: 14 }))]), []);
    assert.deepEqual(missingLines([]), []);
});

test('缺哪幾組：一個人一句，整個動作沒錄的寫在一起，缺很多組的只寫前四組', () => {
    const drop = (rows, ...ids) => rows.filter(r => !ids.includes(r.workout + ' ' + r.condition));
    assert.deepEqual(missingLines([...drop(all('B', 'basic', ['squat', 'plank']), 'squat cave', 'plank sag'), ...all('A')]),
        ['受測者 B：深蹲「故意膝蓋內夾」；棒式「故意塌腰」；弓箭步、伏地挺身整個沒錄']);
    // 第 2 組有沒有提示照代號寫，主持人才知道要補哪一種
    assert.deepEqual(missingLines(['A', 'B'].flatMap(s => drop(all(s, 'trial'), 'squat try2'))),
        ['受測者 A「提示有沒有用」：深蹲「第 2 組（有提示）」', '受測者 B「提示有沒有用」：深蹲「第 2 組（不提示）」']);
    // 每個人都撐三次棒式（12/28）：只撐棒式的人，不用提醒其他三個動作；少撐一次還是要說。兩支手機的檔案放在一起，做過別的動作就照舊
    assert.deepEqual(missingLines([...all('C', 'basic', ['plank']), ...all('C', 'trial')]), []);
    assert.deepEqual(missingLines(drop(all('C', 'basic', ['plank']), 'plank pike')), ['受測者 C：棒式「故意屁股太高」']);
    assert.deepEqual(missingLines(all('C', 'basic', ['plank', 'squat'])), ['受測者 C：弓箭步、伏地挺身整個沒錄']);
    // 手機怎麼擺：只看他做的那個動作
    assert.deepEqual(missingLines(all('A', 'place', ['squat']).slice(0, 7)),
        ['受測者 A「手機怎麼擺」：深蹲「斜 45° 3.6 公尺」「正面 0.9 公尺」「正面 1.8 公尺」「正面 2 公尺」等 5 組']);
});

test('錄到了但一下都沒數到：也提醒；重錄過的、手機怎麼擺的不提醒', () => {
    const [good, ...rest] = all('A'), c = conditionsFor('squat')[0];
    const lines = missingLines([row('A', 'squat', c, { n: 0 }), ...rest]);
    assert.deepEqual(lines, ['受測者 A：深蹲「做對」有錄，但一下都沒數到。人在不在畫面裡？要的話重錄']);
    assert.deepEqual(missingLines([row('A', 'squat', c, { n: 0, redo: true }), good, ...rest]), [], '後來重錄成功了');
    const place = all('A', 'place', ['squat']);
    assert.deepEqual(missingLines([row('A', 'squat', conditionsFor('squat', 'place')[0], { n: 0 }), ...place.slice(1)]), []);
    // 「提示有沒有用」：腿一直看得到、每一下都太淺，是 0／10，不用重錄；常常看不到腿才提醒
    const trial = seen => conditionsFor('squat', 'trial', 'A').map((t, k) => ({ ...row('A', 'squat', t, { n: k ? 10 : 0 }), seen }));
    assert.deepEqual(missingLines(trial(0.97)), []);
    assert.deepEqual(missingLines(trial(0.3)), ['受測者 A「提示有沒有用」：深蹲「第 1 組（不提示）」有錄，但一下都沒數到。人在不在畫面裡？要的話重錄']);
    assert.deepEqual(missingLines([row('B', 'pushup', conditionsFor('pushup', 'tired')[0], { n: 0 })]), ['受測者 B「做到累」：伏地挺身「做到做不動」有錄，但一下都沒數到。人在不在畫面裡？要的話重錄']);
    assert.deepEqual(missingSets([row('A', 'squat', c, { n: 0 }), ...rest]).map(m => m.empty), [[{ workout: 'squat', name: '做對' }]]);
});
