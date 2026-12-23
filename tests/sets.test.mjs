// 還能再做幾下、下一組做幾下、休息多久、下次做幾下（js/analysis/sets.js，12/24）
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };

const { ASK, EFFORTS, PLAN_NOTED, REST, SET_RANGE, amountOf, formOf, lastBest, nextSet, nextTime, restText, saveEffort, savedEffort } = await import('../js/analysis/sets.js');
const { coachFacts, topFix, fixedAdvice } = await import('../js/analysis/coach.js');
const { suggestStep, PLAN_ORDER } = await import('../js/analysis/plan.js');
const { validSession } = await import('../js/analysis/session.js');
const { validGoal } = await import('../js/analysis/goal.js');
const { cloudSession } = await import('../js/cloud/sync.js');
const { coachPrompt, replyProblem } = await import('../js/cloud/ai-coach.js');

const DAY = 86400000, START = new Date(2026, 11, 24, 8, 0).getTime();
function reps(count, { clean = count, good = count, errors = {}, date = START, workout = 'squat', ...extra } = {}) {
    const s = { workout, date, minutes: 1, count, clean, errors, good, close: count - good, shallow: 0, best: 80, average: 85, tempo: 2.5, similarity: 90, ...extra };
    assert.equal(validSession(s), true, '測試用的紀錄格式要對');
    return s;
}
const hold = (best, { clean = 1, errors = {}, date = START, ...extra } = {}) => ({ workout: 'plank', date, minutes: 1, count: 1, clean, errors, seconds: [Math.floor(best)], best, total: best, ...extra });

test('問的那一句：三個答案都有字，短到手機一行放得下；課表做完的回答每一種都有說明', () => {
    for (const ask of Object.values(ASK)) {
        assert.match(ask.text, /？$/);
        for (const e of EFFORTS) assert.ok(ask[e].length >= 2 && ask[e].length <= 4, ask[e]);
    }
    for (const e of EFFORTS) assert.match(PLAN_NOTED[e], /^記下了：/);
});

test('下一組：很累少兩成、休息 2 分鐘；剛好一樣多、1 分半；還有力氣多兩成、1 分鐘', () => {
    const list = s => EFFORTS.map(e => { const n = nextSet(s, e); return [n.goal, n.rest]; });
    assert.deepEqual(list(reps(10)), [[8, 120], [10, 90], [12, 60]]);
    assert.deepEqual(list(reps(20)), [[16, 120], [20, 90], [24, 60]]);
    assert.deepEqual(list(hold(32)), [[25, 120], [30, 90], [40, 60]]);
    // 做很少的時候不會變成 0 下、0 秒；棒式最少 10 秒（最後 5 秒要倒數）
    assert.deepEqual(list(reps(1)), [[1, 120], [1, 90], [3, 60]]);
    assert.deepEqual(list(hold(8)), [[10, 120], [10, 90], [15, 60]]);
    // 一組最多建議到 30 下、120 秒；自己已經做更多的不叫他少做
    assert.deepEqual([nextSet(reps(28), 'easy').goal, nextSet(reps(50), 'easy').goal, nextSet(hold(118), 'easy').goal], [30, 50, 120]);
});

test('下一組：動作不好先少做，不管累不累；設了目標就照目標；每一種都有一句原因', () => {
    const poor = reps(10, { clean: 4, errors: { lean: 6 } });
    for (const e of EFFORTS) assert.deepEqual([nextSet(poor, e).goal, nextSet(poor, e).why], [8, '先把動作做好'], e);
    // 普通（沒有八成做對）：說有力氣也先不加
    assert.deepEqual([nextSet(reps(10, { clean: 7, errors: { lean: 3 } }), 'easy').goal], [10]);
    for (const e of EFFORTS) assert.deepEqual(nextSet(poor, e, 15), { goal: 15, rest: REST[e], why: '照你設的目標' });
    for (const s of [reps(10), poor, hold(30), hold(30, { clean: 0, errors: { sag: 1 } }), reps(3, { clean: 0, good: 0, front: 3, close: 0, best: undefined, average: undefined })]) {
        for (const e of EFFORTS) assert.ok(nextSet(s, e).why.length > 3 && validGoal(s.workout, nextSet(s, e).goal), s.workout + e);
    }
});

test('做得怎樣：八成以上才算好；全部看不到姿勢的不知道', () => {
    assert.deepEqual([reps(10), reps(10, { clean: 8, errors: { lean: 2 } }), reps(10, { clean: 7, errors: { lean: 3 } }), reps(10, { good: 7 }), reps(10, { clean: 4, errors: { lean: 6 } })].map(formOf), ['good', 'good', 'ok', 'ok', 'poor']);
    assert.equal(formOf(reps(3, { clean: 0, good: 0, close: 0, front: 3, best: undefined, average: undefined })), 'unknown');
    assert.deepEqual([hold(30), hold(30, { clean: 0, errors: { sag: 1 } }), hold(30, { clean: 0, front: 1 })].map(formOf), ['good', 'ok', 'unknown']);
});

test('同一個數字：成績單、教練建議、智慧課表、給 Gemini 的「下次做幾下」都一樣', () => {
    const ask = [null, ...EFFORTS];
    for (const n of [1, 2, 3, 6, 10, 15, 29, 30]) for (const effort of ask) {
        const s = { ...reps(n), ...(effort ? { effort } : {}) }, facts = coachFacts(s, null), plan = suggestStep('squat', [s]).goal;
        assert.equal(plan, nextTime(s), n + String(effort));
        assert.ok(topFix(facts).title.endsWith('做 ' + plan + ' 下'), topFix(facts).title + plan);
        assert.ok(fixedAdvice(facts).join('').includes('做 ' + plan + ' 下'), fixedAdvice(facts).join(''));
        assert.ok(coachPrompt(facts).includes('"下次做幾下":' + plan));
        assert.equal(replyProblem('每一下都很穩，下次做 ' + plan + ' 下試試看。', facts), null);
    }
    for (const sec of [3, 6, 23, 32.6, 118, 120]) for (const effort of ask) {
        const s = { ...hold(sec), ...(effort ? { effort } : {}) }, facts = coachFacts(s, null), plan = suggestStep('plank', [s]).goal;
        assert.equal(plan, nextTime(s), sec + String(effort));
        assert.match(topFix(facts).title, new RegExp('^(撐到|一樣撐) ' + plan + ' 秒$'));
        assert.ok(coachPrompt(facts).includes('"下次撐幾秒":' + plan));
    }
    // 超過 30 下的：自己做多少都可以，不叫人再加；課表每一項還是最多 30 下
    assert.deepEqual([nextTime(reps(40)), suggestStep('squat', [reps(40)]).goal, topFix(coachFacts(reps(40), null)).title], [40, 30, '一樣做 40 下']);
    assert.match(topFix(coachFacts(reps(40), null)).why, /^一組 40 下很多了，不用再加/);
});

test('快做到底了：不叫人多做，說明留 2～3 下就夠；今天做了好幾組，照最多的那一組算', () => {
    const hard = topFix(coachFacts(reps(10, { effort: 'hard' }), null));
    assert.deepEqual(hard, { kind: 'next', title: '一樣做 10 下', why: '你說快做到底了。留 2～3 下的力氣就夠有效，不用每次做到沒力。' });
    assert.match(topFix(coachFacts(hold(30, { effort: 'hard' }), null)).why, /^你說很累。/);
    const sets = [reps(10, { effort: 'right' }), reps(9, { date: START + 180000 }), reps(7, { date: START + 360000, effort: 'hard' })], found = lastBest('squat', sets);
    assert.deepEqual([found.best.count, found.sets], [10, 3]);
    assert.equal(topFix(coachFacts(sets[2], null, found)).title, '第一組做 11 下');
    assert.equal(suggestStep('squat', sets).goal, 11);
});

test('上次運動那天做得最多的一組：別天、別的動作不算；一樣多拿後面那組；沒有紀錄是 null', () => {
    const list = [reps(30, { date: START - DAY }), reps(10), reps(5, { workout: 'pushup', date: START + 60000 }), reps(10, { date: START + 180000, effort: 'easy' })];
    assert.deepEqual([lastBest('squat', list).best.effort, lastBest('squat', list).sets], ['easy', 2]);
    assert.equal(lastBest('lunge', list), null);
    for (const bad of [null, 'x', [null, 3]]) assert.equal(lastBest('squat', bad), null);
    for (const id of ['constructor', '__proto__', '', null]) assert.equal(lastBest(id, list), null);
    assert.deepEqual([amountOf(reps(10)), amountOf(hold(32.9))], [10, 32]);
});

test('休息幾秒怎麼說', () => {
    assert.deepEqual([45, 60, 90, 120, 75].map(restText), ['45 秒', '1 分鐘', '1 分半', '2 分鐘', '1 分 15 秒']);
});

test('答案存在這台裝置：找得到是哪一筆、課表一次記好幾筆；不上傳雲端；被改過的當作沒回答', () => {
    const list = [reps(10), reps(8, { workout: 'pushup', date: START + 1000 }), reps(9, { date: START + 180000 })];
    store.set('workoutHistory', JSON.stringify(list));
    saveEffort([list[2]], 'hard');
    assert.deepEqual(JSON.parse(store.get('workoutHistory')).map(s => s.effort), [undefined, undefined, 'hard']);
    assert.equal(list[2].effort, 'hard', '手上那一筆也記');
    saveEffort([list[0], list[1]], 'easy');
    assert.deepEqual(JSON.parse(store.get('workoutHistory')).map(s => s.effort), ['easy', 'easy', 'hard']);
    saveEffort([list[0]], 'constructor');
    assert.equal(JSON.parse(store.get('workoutHistory'))[0].effort, 'easy', '不認得的答案不存');
    for (const s of JSON.parse(store.get('workoutHistory'))) assert.equal(validSession(s), true);
    assert.equal('effort' in cloudSession(list[2]), false);
    for (const bad of [{ effort: 'constructor' }, { effort: 3 }, {}, null, undefined]) assert.equal(savedEffort(bad), null);
    // 紀錄壞掉、不能存：不會出錯
    store.set('workoutHistory', '{壞掉');
    saveEffort([list[0]], 'right');
    store.set('workoutHistory', '{}');
    saveEffort([list[0]], 'right');
});

test('範圍：四個動作、每一種答案、從很少到很多，下次和下一組都是可以用的目標', () => {
    for (const id of PLAN_ORDER) for (let n = 1; n <= 60; n++) for (const effort of EFFORTS) for (const clean of [0, n]) {
        const s = id === 'plank' ? hold(n * 5, { clean: clean ? 1 : 0, errors: clean ? {} : { sag: 1 }, effort }) : { ...reps(n, { workout: id, clean, errors: clean ? {} : { lean: n } }), effort };
        for (const goal of [nextTime(s), nextSet(s, effort).goal]) assert.ok(validGoal(id, goal), id + n + effort + goal);
        const [min, max] = SET_RANGE[id === 'plank' ? 'hold' : 'reps'];
        assert.ok(nextTime(s) >= min && nextTime(s) <= Math.max(max, amountOf(s)));
    }
});
