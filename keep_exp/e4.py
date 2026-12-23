def edit(p, pairs):
    t=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert t.count(a)==1,(p,t.count(a),a[:80]); t=t.replace(a,b)
    open(p,'w',encoding='utf8').write(t)
edit('js/analysis/sets.js',[
("""//   動作不好先不加；一半以上有錯誤先少做兩成
export function nextTime(s) {
    const form = formOf(s), effort = savedEffort(s);
    if (WORKOUTS[s.workout].kind === 'hold') {
        const n = down5(s.best);
        return form !== 'good' || effort === 'hard' ? n : upTo(n, n + (effort === 'easy' ? 2 : 1) * HOLD_STEP, 'hold');
    }
    if (form === 'poor') return Math.round(s.count * 0.8);
    if (form !== 'good' || effort === 'hard') return s.count;
    return upTo(s.count, s.count + (effort === 'easy' ? tenth(s.count, 0.2, 2) : tenth(s.count, 0.1, 1)), 'reps');
}
""","""//   動作不好先不加；一半以上有錯誤先少做兩成。只做 1、2 下的下次也從 3 下開始（SET_RANGE）
export function nextTime(s) {
    const form = formOf(s), effort = savedEffort(s), kind = WORKOUTS[s.workout].kind, hold = kind === 'hold';
    const n = hold ? down5(s.best) : s.count;
    const goal = form === 'poor' ? Math.round(n * 0.8)
        : form !== 'good' || effort === 'hard' ? n
        : upTo(n, n + (hold ? (effort === 'easy' ? 2 : 1) * HOLD_STEP : effort === 'easy' ? tenth(n, 0.2, 2) : tenth(n, 0.1, 1)), kind);
    return Math.max(SET_RANGE[kind][0], goal);
}
"""),
])
edit('tests/coach.test.mjs',[
("'good', 'kind', 'lowest', 'name', 'rhythm'","'good', 'kind', 'lowest', 'name', 'next', 'rhythm'"),
("相似 95%）。下次可以多做 2 下，或每一下放慢一點。']);","相似 95%）。下次做 7 下。']);"),
("'最久撐了 0:32，下次試試多撐 5 秒。']);","'最久撐了 0:32，下次一樣撐 30 秒。']);"),
("""才能判斷有沒有到位、有沒有錯誤。', '下次可以多做 2 下，或每一下放慢一點。']);""","""才能判斷有沒有到位、有沒有錯誤。', '下次一樣做 3 下。']);"""),
])
edit('tests/score-card.test.mjs',[
("{ kind: 'next', title: '多做 2 下', why:","{ kind: 'next', title: '做 4 下', why:"),
("{ kind: 'next', title: '多撐 5 秒', why:","{ kind: 'next', title: '撐到 30 秒', why:"),
])
edit('tests/plank.test.mjs',[("assert.equal(topFix(coachFacts(old, null)).title, '多撐 5 秒');","assert.equal(topFix(coachFacts(old, null)).title, '撐到 20 秒');")])
edit('tests/plan.test.mjs',[
("test('計次的動作：上次做得不錯多一點、錯誤多先少做、普通做一樣多；只看最近一次', () => {","test('計次的動作：上次做得不錯多一點、錯誤多先少做、普通做一樣多；只看上次運動那天做得最多的一組', () => {"),
("""    // 只看最近一次（紀錄是舊的在前面）；別的動作的紀錄不算
    const history = [reps('squat', 30, 30, 30, {}, 1), reps('pushup', 5, 5, 5, {}, 2), reps('squat', 6, 6, 6, {}, 3)];
""","""    // 只看上次運動那天（紀錄是舊的在前面）；別的動作的紀錄不算
    const day = 86400000, history = [reps('squat', 30, 30, 30, {}, day), reps('pushup', 5, 5, 5, {}, 2 * day), reps('squat', 6, 6, 6, {}, 3 * day)];
"""),
("""    assert.equal(suggestStep('lunge', history).goal, 10);
});

test('計次的範圍 3～30 下""","""    assert.equal(suggestStep('lunge', history).goal, 10);
    // 那天連著做了三組，後面累了越做越少：照最多的那一組排，不會越排越少
    const sets = [10, 9, 7].map((n, i) => reps('squat', n, n, n, {}, 3 * day + i * 180000));
    assert.deepEqual([suggestStep('squat', sets).goal, suggestStep('squat', sets).why], [11, '上次最多的一組 10 下、做得不錯，多 1 下']);
});

test('你說還能再做幾下（12/24）：很輕鬆多兩成、快做到底了一樣多；動作不好先顧動作', () => {
    const say = (s, effort) => { const step = suggestStep(s.workout, [{ ...s, effort }]); return [step.goal, step.why]; };
    assert.deepEqual(say(reps('squat', 10), 'easy'), [12, '上次 10 下、你說還很輕鬆，多 2 下']);
    assert.deepEqual(say(reps('squat', 10), 'right'), [11, '上次 10 下、做得不錯，多 1 下']);
    assert.deepEqual(say(reps('squat', 10), 'hard'), [10, '上次 10 下、你說快做到底了，這次一樣多就好']);
    assert.deepEqual(say(reps('squat', 10, 4, 10, { lean: 6 }), 'easy'), [8, '上次 10 下有 6 下要注意，先少做幾下、把動作做好']);
    assert.deepEqual(say(hold(23), 'easy'), [30, '上次最久 23 秒、你說還很輕鬆，這次 30 秒']);
    assert.deepEqual(say(hold(23), 'hard'), [20, '上次最久 23 秒、你說撐不住了，這次 20 秒就好']);
    // 被改過的答案當作沒回答
    for (const bad of ['constructor', 'EASY', 2, null, {}]) assert.equal(say(reps('squat', 10), bad)[0], 11, String(bad));
});

test('計次的範圍 3～30 下"""),
])
