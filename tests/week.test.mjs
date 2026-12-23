// 每週的目標（js/analysis/week.js）、破紀錄當場說（js/analysis/record.js）（12/24）
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };

const { WEEK_GOALS, WEEK_DEFAULT, activeDays, loadWeekGoal, saveWeekGoal, weekOf, weekNews } = await import('../js/analysis/week.js');
const { RecordWatch } = await import('../js/analysis/record.js');
const { bestBefore, news } = await import('../js/analysis/score-card.js');
const { repLine } = await import('../js/ui/speech-plan.js');

test('最近 7 天哪幾天有運動：今天在最後，一天做好幾次算一天，超過 7 天的不算，資料被改過的不算', () => {
    const now = new Date(2026, 11, 22, 8, 30).getTime(), at = (d, h = 20) => ({ date: new Date(2026, 11, d, h).getTime() });
    assert.deepEqual(activeDays([at(22, 7), at(21), at(21, 9), at(16, 0), at(15, 23)], now), [true, false, false, false, false, true, true]);
    // 跨月：12/2 往前 7 天是 11/26
    assert.deepEqual(activeDays([{ date: new Date(2026, 10, 26, 12).getTime() }], new Date(2026, 11, 2, 1).getTime()), [true, false, false, false, false, false, false]);
    for (const bad of [null, undefined, 'x', [null, {}, { date: 'x' }]]) assert.deepEqual(activeDays(bad, now), Array(7).fill(false));
});

test('每週目標：預設 2 天；存在這台裝置；被改過的用預設', () => {
    assert.equal(loadWeekGoal(), WEEK_DEFAULT);
    for (const n of WEEK_GOALS) assert.deepEqual([saveWeekGoal(n), loadWeekGoal()], [n, n]);
    for (const bad of [0, 1, 6, 2.5, '3', null, undefined, {}]) assert.equal(saveWeekGoal(bad), WEEK_DEFAULT, String(bad));
    for (const bad of ['{', '"3"', '99', 'null', '[]']) { store.set('weekGoal', bad); assert.equal(loadWeekGoal(), WEEK_DEFAULT, bad); }
});

test('幾天、做到了沒：首頁寫「1／2 天」，做到了寫「3 天」；螢幕閱讀器念完整的一句', () => {
    const now = new Date(2026, 11, 24, 20).getTime(), at = (d, h = 9) => ({ date: new Date(2026, 11, d, h).getTime() });
    const one = weekOf([at(20)], 2, now), three = weekOf([at(18), at(20), at(24), at(24, 10)], 2, now);
    assert.deepEqual([one.n, one.done, one.short, one.text], [1, false, '1／2 天', '最近 7 天運動 1 天，目標 2 天']);
    assert.deepEqual([three.n, three.done, three.short, three.text], [3, true, '3 天', '最近 7 天運動 3 天，做到每週 2 天的目標']);
    assert.equal(weekOf([], 2, now).short, '0／2 天');
});

test('剛好做到每週目標的那一次才說；同一天第二組、已經超過的、還沒到的都不說', () => {
    const now = new Date(2026, 11, 24, 20).getTime(), at = (d, h = 9) => ({ date: new Date(2026, 11, d, h).getTime() });
    assert.equal(weekNews([at(20), at(24)], 2, 1, now), '最近 7 天運動 2 天，做到每週的目標');
    assert.equal(weekNews([at(20), at(24), at(24, 10)], 2, 1, now), '', '同一天第二組');
    assert.equal(weekNews([at(18), at(20), at(24)], 2, 1, now), '', '本來就做到了');
    assert.equal(weekNews([at(24)], 2, 1, now), '');
    // 智慧課表一次存好幾筆：都是這次做的，要說；今天早上已經做過就不說
    assert.equal(weekNews([at(20), at(24, 9), at(24, 9), at(24, 9)], 2, 3, now), '最近 7 天運動 2 天，做到每週的目標');
    assert.equal(weekNews([at(20), at(24, 7), at(24, 9), at(24, 9), at(24, 9)], 2, 3, now), '');
    // 7 天以前的不算：12/17 的已經出去了
    assert.equal(weekNews([at(17), at(20), at(24)], 2, 1, now), '最近 7 天運動 2 天，做到每週的目標');
    for (const bad of [null, 'x', [null, {}]]) assert.equal(weekNews(bad, 2, 1, now), '');
});

test('破紀錄：比以前最多的還多才算，一組只說一次；第一、二次做（沒有兩次紀錄）、示範、實測不說', () => {
    const w = new RecordWatch(), good = Array.from({ length: 12 }, () => ({ errors: [], depth: 'good' }));
    w.start(10);
    assert.deepEqual([9, 10].map(n => [w.update(n, good), w.take()]), [[false, false], [false, false]]);
    assert.deepEqual([w.update(11, good), w.take(), w.update(12, good), w.take()], [true, true, true, false]);
    // 那一下做錯、先不說（沒有 take）：下一下再說
    w.start(10);
    w.update(11, good);
    assert.deepEqual([w.update(12, good), w.take(), w.take()], [true, true, false]);
    for (const none of [null, undefined, NaN, '10']) { w.start(none); assert.equal(w.update(99, good), false, String(none)); }
    // 換一組重新算
    w.start(5);
    assert.equal(w.take(), false);
});

test('破紀錄：一半以上做錯、太淺時不說（不要為了破紀錄亂做）；改好了再說；看不到姿勢的不算在裡面', () => {
    const w = new RecordWatch(), bad = { errors: ['lean'], depth: 'good' }, shallow = { errors: [], depth: 'shallow' }, good = { errors: [], depth: 'good' }, front = { front: true };
    w.start(2);
    assert.equal(w.update(3, [bad, bad, good]), false);
    assert.equal(w.update(3, [shallow, shallow, good]), false);
    assert.equal(w.update(4, [bad, bad, good, good]), true);
    w.start(2);
    assert.equal(w.update(3, [front, front, front]), true, '只數次數的照樣算');
    w.start(23);
    assert.equal(w.update(24, []), true, '棒式：還在撐，還沒有做完的一次');
});

test('運動中說的「新紀錄」和成績單「是目前最多的一次」是同一件事', () => {
    const s = (count, date) => ({ workout: 'squat', count, clean: count, good: count, close: 0, shallow: 0, errors: {}, date, minutes: 1, tempo: 2 });
    const DAY = 86400000, past = [s(8, DAY), s(10, 2 * DAY)], good = n => Array.from({ length: n }, () => ({ errors: [], depth: 'good' }));
    assert.equal(bestBefore('squat', past), 10);
    for (const list of [[], past.slice(0, 1), past, null]) for (const n of [7, 9, 10, 11, 20]) {
        const w = new RecordWatch();
        w.start(bestBefore('squat', list));
        for (let i = 1; i <= n; i++) w.update(i, good(i));
        assert.equal(w.broken, news(s(n, 3 * DAY), list || []).record, JSON.stringify([list && list.length, n]));
    }
    assert.equal(bestBefore('plank', past), null);
});

test('破紀錄那一下講的話：「11 下，新紀錄」；有要改的先講要改的；只講錯誤、不講話時不講', () => {
    assert.deepEqual(repLine('full', 11, 'good', [], null, true), { kind: 'count', text: '11 下，新紀錄' });
    assert.deepEqual(repLine('full', 15, 'good', [], 92, true), { kind: 'count', text: '15 下，92 分，新紀錄' });
    assert.deepEqual(repLine('full', 11, 'close', [], null, true), { kind: 'count', text: '11 下，新紀錄' });
    assert.deepEqual(repLine('full', 11, 'good', ['越來越淺了'], null, true), { kind: 'form', text: '11 下，越來越淺了' });
    assert.equal(repLine('errors', 11, 'good', [], null, true), null);
    assert.equal(repLine('off', 11, 'good', [], null, true), null);
});
