// 語音對話教練（12/1，js/analysis/voice-reply.js）：問幾下了、撐多久、做得怎樣的回答
//   次數和儀表板一樣、秒數無條件捨去、目標還差多少；做得怎樣：到位幾下、最常出現的錯誤；自由模式、還沒做完一下、壞掉的資料
import test from 'node:test';
import assert from 'node:assert/strict';
import { countReply, reportReply } from '../js/analysis/voice-reply.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { errorShort } from '../js/analysis/form.js';

test('幾下了、撐多久：和儀表板一樣，秒數無條件捨去，有目標寫還差多少', () => {
    assert.equal(countReply(WORKOUTS.squat, { reps: 8 }), '深蹲 8 下');
    assert.equal(countReply(WORKOUTS.squat, { reps: 8 }, 10), '深蹲 8 下，還差 2 下');
    assert.equal(countReply(WORKOUTS.pushup, { reps: 10 }, 10), '伏地挺身 10 下，目標 10 下達成了');
    assert.equal(countReply(WORKOUTS.lunge, null), '弓箭步 0 下');
    assert.equal(countReply(WORKOUTS.plank, { seconds: 23.9 }), '棒式撐了 23 秒');
    assert.equal(countReply(WORKOUTS.plank, { seconds: 23.9 }, 30), '棒式撐了 23 秒，還差 7 秒');
    assert.equal(countReply(WORKOUTS.plank, { seconds: 31 }, 30), '棒式撐了 31 秒，目標 30 秒達成了');
    assert.match(countReply(WORKOUTS.free, null), /自由模式/);
    // 壞掉的值
    assert.equal(countReply(WORKOUTS.squat, { reps: NaN }, NaN), '深蹲 0 下');
    assert.equal(countReply(WORKOUTS.plank, { seconds: 'x' }), '棒式撐了 0 秒');
});

test('做得怎樣：幾下、到位幾下、最常出現的錯誤', () => {
    const reps = [
        { depth: 'good', errors: [] },
        { depth: 'good', errors: ['lean'] },
        { depth: 'shallow', errors: ['lean', 'heel'] },
        { depth: 'good', errors: ['heel'] },
        { depth: 'good', errors: ['lean'] }
    ];
    assert.equal(reportReply(WORKOUTS.squat, reps, errorShort), '深蹲 5 下，到位 4 下，最常出現的是' + errorShort('lean') + ' 3 下');
    assert.equal(reportReply(WORKOUTS.squat, [{ depth: 'good', errors: [] }, { depth: 'good' }], errorShort), '深蹲 2 下，每一下都到位，沒有動作錯誤');
    assert.equal(reportReply(WORKOUTS.plank, [{ errors: ['sag'] }, { errors: [] }], errorShort), '棒式撐了 2 次，最常出現的是' + errorShort('sag') + ' 1 次');
    assert.match(reportReply(WORKOUTS.squat, [], errorShort), /還沒有做完一下/);
    assert.match(reportReply(WORKOUTS.free, reps, errorShort), /自由模式/);
    assert.match(reportReply(WORKOUTS.squat, [null, undefined, { depth: 'good', errors: 'lean' }], errorShort), /^深蹲 1 下，每一下都到位，沒有動作錯誤$/);
});

test('做得怎樣（正面也數，12/14）：到位只看側面數的，另外說正面數了幾下；全部正面說側身才看得到姿勢', () => {
    const front = { depth: null, errors: [], front: true };
    assert.equal(reportReply(WORKOUTS.squat, [{ depth: 'good', errors: [] }, front, front], errorShort), '深蹲 3 下，側面數的每一下都到位，正面數的 2 下只數次數，沒有動作錯誤');
    assert.equal(reportReply(WORKOUTS.lunge, [front, front], errorShort), '弓箭步 2 下，正面數的 2 下只數次數，側身才看得到姿勢');
    assert.equal(reportReply(WORKOUTS.squat, [{ depth: 'close', errors: ['lean'] }, front], errorShort), '深蹲 2 下，到位 0 下，正面數的 1 下只數次數，最常出現的是' + errorShort('lean') + ' 1 下');
});
