// 2 分鐘動作體檢（js/analysis/checkup.js，12/24）：四項怎麼量、好不好、先練哪一個、和上次比；畫面在 tests/browser/checkup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const { CHANGE, CHECK, CheckRun, checkFocus, cleanCheck, clearChecks, firstFix, homeLine, loadChecks, RETEST_DAYS, rowNews, saveCheck, verdict } = await import('../js/analysis/checkup.js');
const { PlanRun, focusText, stepSpeech, suggestPlan, suggestStep } = await import('../js/analysis/plan.js');
const { checkScript, runCheck } = await import('./checkup.mjs');
const { PHONES } = await import('./person.mjs');

const DAY = 86400000, NOW = Date.UTC(2026, 11, 24, 4);
const GOOD = { depth: { n: 5, good: 5, level: -2, errors: {} }, knees: { n: 5, cave: 0 }, sides: { n: 6, left: { n: 3, drop: 50 }, right: { n: 3, drop: 48 }, errors: {} }, core: { sec: 30, errors: {} } };
const levels = rows => CHECK.map(c => verdict(c.id, rows[c.id]).level);

test('從頭做到尾：兩分鐘以內做完四項，都做得好的人四項都是綠的', () => {
    const { run, said, at } = runCheck(checkScript(), PHONES.桌上);
    assert.ok(run.finished && at.length === 4 && at[3] <= 120, at.join('、') + ' 秒');
    assert.deepEqual(said, []);
    assert.deepEqual(levels(run.rows), ['good', 'good', 'good', 'good']);
    assert.equal(firstFix(run.rows), null);
});

test('做不好的地方都量得到：膝蓋內夾、右腳在前比較淺、棒式撐不住就停；忘了轉身的那幾下不算、說怎麼站', () => {
    for (const phone of ['地上', '椅子上', '桌上']) {
        const { run, said } = runCheck(checkScript({ cave: [0, 0.08, 0.08, 0, 0.08], weak: 0.12, hold: 14, wrong: 2 }), PHONES[phone]);
        assert.deepEqual(said, ['面對手機做才算', '面對手機做才算'], phone);
        assert.deepEqual(levels(run.rows), ['good', 'work', 'work', 'work'], phone);
        assert.equal(run.rows.knees.cave, 3, phone);
        assert.equal(verdict('sides', run.rows.sides).value, '右腳在前比較淺', phone);
        assert.ok(run.rows.core.sec >= 13 && run.rows.core.sec <= 14, phone + ' ' + run.rows.core.sec);
        assert.deepEqual([firstFix(run.rows).id, firstFix(run.rows).drill.id], ['knees', 'wide'], phone);
    }
});

test('蹲得淺、上身倒太低：說差幾度才平行；有做錯的先說做錯的', () => {
    const shallow = runCheck(checkScript({ deep: 84 }), PHONES.桌上).run.rows.depth, lean = runCheck(checkScript({ lean: 62 }), PHONES.桌上).run.rows.depth;
    assert.equal(shallow.good, 0);
    assert.match(verdict('depth', shallow).note, /^大腿平均差 \d+° 才和地面平行$/);
    assert.equal(verdict('depth', shallow).fix.id, 'depth');
    assert.equal(verdict('depth', lean).fix.id, 'lean');
    assert.match(verdict('depth', lean).value, /^上身前傾 [2-5] 下$/);
});

test('每一項都可以跳過（哪裡會痛就不做）；做完就沒有這顆按鈕', () => {
    const run = new CheckRun();
    assert.equal(run.skipText(), '跳過這一項');
    // 做了 1 下才說會痛：那一下不留，寫「這次沒做」，不是「看不清楚」
    run.drop();
    run.record([{ depth: 'good', level: 0, errors: [] }]);
    for (let i = 0; i < 4; i++) run.advance(i);
    assert.deepEqual([run.finished, run.skipText(), run.result(1)], [true, '', null]);
    assert.equal(new PlanRun([{ workout: 'squat', goal: 5 }]).skipText(), '');
});

test('一項一項的說法：到位、差一點、先練這個、沒看到', () => {
    const say = (id, row) => { const v = verdict(id, row); return [v.level, v.value]; };
    assert.deepEqual(say('depth', { n: 5, good: 4, level: 5, errors: { lean: 1 } }), ['good', '5 下裡 4 下到位'], '只錯一下可能是偵測跳了一下');
    assert.equal(verdict('depth', { n: 5, good: 4, level: 5, errors: {} }).note, '大腿平均和地面平行', '到位的不說差 5°');
    assert.deepEqual(say('depth', { n: 5, good: 1, level: 12, errors: {} }), ['watch', '5 下裡 1 下到位']);
    assert.deepEqual(say('depth', { n: 5, good: 0, level: 40, errors: {} }), ['work', '5 下裡 0 下到位']);
    assert.deepEqual(say('knees', { n: 5, cave: 1 }), ['watch', '5 下裡 1 下往內夾']);
    assert.deepEqual(say('sides', { n: 10, errors: {} }), ['none', '看不出來']);
    assert.deepEqual(say('sides', { ...GOOD.sides, errors: { lean: 3 } }), ['watch', '上身前傾 3 下']);
    assert.deepEqual(say('core', { sec: 12, errors: { sag: 1 } }), ['work', '塌腰']);
    assert.deepEqual([22, 12, 30].map(sec => verdict('core', { sec, errors: {} }).level), ['watch', 'work', 'good']);
    assert.match(verdict('core', { sec: 30, front: true, errors: {} }).note, /看不到腰/);
    assert.deepEqual([say('depth', null), say('depth', { n: 2, good: 2, level: 0, errors: {} })[0], say('core', { sec: 0, errors: {} })[0]], [['none', '這次沒做'], 'none', 'none']);
});

test('先練哪一個：做錯的先，差一點的後面；每一種都有對應的練習', () => {
    const fix = rows => { const f = firstFix({ ...GOOD, ...rows }); return f && [f.id, f.drill && f.drill.id]; };
    assert.equal(fix({}), null);
    assert.deepEqual(fix({ knees: { n: 5, cave: 1 }, core: { sec: 10, errors: {} } }), ['core', 'kneePlank'], '差一點的讓給要先練的');
    assert.deepEqual(fix({ knees: { n: 5, cave: 1 } }), ['knees', 'wide']);
    assert.deepEqual(fix({ depth: { n: 5, good: 0, level: 40, errors: {} }, sides: { ...GOOD.sides, right: { n: 3, drop: 30 } } }), ['depth', 'chair']);
    for (const [id, row] of [['depth', { n: 5, good: 2, level: 0, errors: { heel: 3 } }], ['depth', { n: 5, good: 2, level: 0, errors: { lean: 3 } }], ['sides', { ...GOOD.sides, errors: { knee: 2 } }], ['core', { sec: 9, errors: { pike: 1 } }]]) assert.ok(fix({ [id]: row })[1], id);
});

test('和上次比：大過同一個人量兩次本來就會差的才說變了', () => {
    const news = (id, now, then) => { const n = rowNews(id, now, then); return n && n.trend + ' ' + n.text; };
    const depth = level => ({ n: 5, good: 3, level, errors: {} });
    assert.equal(news('depth', depth(3), depth(15)), 'up 比上次低 12°');
    assert.equal(news('depth', depth(3), depth(3 + CHANGE.level - 1)), 'same 和上次差不多');
    assert.equal(news('depth', depth(20), depth(5)), 'down 比上次高 15°');
    assert.equal(news('knees', { n: 5, cave: 0 }, { n: 5, cave: 3 }), 'up 上次 3 下內夾，這次沒有了');
    assert.equal(news('knees', { n: 5, cave: 0 }, { n: 5, cave: 1 }), 'same 和上次差不多', '只有一下，可能是偵測跳了一下');
    assert.equal(news('knees', { n: 5, cave: 2 }, { n: 5, cave: 0 }), 'down 上次沒有往內夾');
    assert.equal(news('sides', GOOD.sides, { ...GOOD.sides, right: { n: 3, drop: 38 } }), 'up 左右比上次接近');
    assert.equal(news('core', { sec: 24, errors: {} }, { sec: 18, errors: {} }), 'up 比上次多 6 秒');
    assert.equal(news('core', GOOD.core, GOOD.core), 'same 和上次一樣久');
    assert.equal(news('knees', GOOD.knees, undefined), null);
    assert.equal(news('sides', { n: 6, errors: {} }, GOOD.sides), null, '這次看不出來，不比');
});

test('存在這台裝置；被改過的那一項不用；首頁那一列：沒量過、量過、過兩週', () => {
    clearChecks();
    assert.deepEqual([loadChecks(), homeLine([]).button, homeLine([]).see], [[], '開始體檢', false]);
    saveCheck({ date: NOW, rows: { ...GOOD, knees: { n: 5, cave: 4 } } });
    assert.deepEqual(loadChecks()[0].rows, { ...GOOD, knees: { n: 5, cave: 4 } });
    const line = homeLine(loadChecks(), NOW + DAY);
    assert.deepEqual([line.title, line.text, line.button, line.see], ['體檢 12/24：先練膝蓋方向', '1/7 以後再測一次，看有沒有進步', '再測一次', true]);
    assert.equal(homeLine(loadChecks(), NOW + RETEST_DAYS * DAY).text, '過兩週了，再測一次看有沒有進步');
    // 只做了一項、那一項做得好：不能說都做得好
    const title = rows => homeLine([{ date: NOW, rows }], NOW).title;
    assert.deepEqual([title(GOOD), title({ depth: GOOD.depth }), title({ ...GOOD, sides: { n: 6, errors: {} } })], ['體檢 12/24：四項都做得好', '體檢 12/24：還有 3 項沒量到', '體檢 12/24：還有 1 項沒量到']);
    const odd = cleanCheck({ date: NOW, rows: { depth: { n: 5, good: 9, level: 0 }, knees: { n: 5, cave: 1, extra: '<b>' }, sides: { n: 6, left: 'x', right: null, errors: { constructor: 3, lean: 2 } }, core: { sec: '30' }, constructor: { n: 1 } } });
    assert.deepEqual(odd.rows, { knees: { n: 5, cave: 1 }, sides: { n: 6, errors: { lean: 2 } } });
    for (const bad of [null, 'x', {}, { date: 'x', rows: GOOD }, { date: NOW, rows: {} }]) assert.equal(cleanCheck(bad), null);
    store.set('checkups', '{壞掉');
    assert.deepEqual(loadChecks(), []);
    for (let i = 0; i < 40; i++) saveCheck({ date: NOW + i, rows: GOOD });
    assert.equal(loadChecks().length, 30);
    clearChecks();
});

test('先量再排課表：量到的弱點，課表開始那一項時提醒；運動紀錄裡有更新的弱點就用紀錄的；一個月以前的不用', () => {
    const list = [{ date: NOW, rows: { ...GOOD, knees: { n: 5, cave: 3 }, sides: { ...GOOD.sides, errors: { lean: 2 } } } }];
    const step = suggestStep('squat', [], {}, checkFocus(list, 'squat', NOW + DAY));
    assert.equal(focusText(step), '體檢時有 3 下膝蓋內夾');
    assert.match(stepSpeech(step, true), /^課表開始：深蹲 10 下，記得.*膝蓋/);
    assert.deepEqual(suggestPlan([], {}, undefined, id => checkFocus(list, id, NOW + DAY)).map(s => s.focus && s.focus.id), ['cave', null, null, 'lean']);
    assert.equal(checkFocus(list, 'squat', NOW + 31 * DAY), null);
    assert.equal(checkFocus([], 'squat', NOW), null);
    const done = { workout: 'squat', date: NOW + DAY, count: 10, clean: 6, good: 10, close: 0, shallow: 0, best: 60, average: 62, tempo: 3, errors: { lean: 4 } };
    assert.equal(suggestStep('squat', [done], {}, checkFocus(list, 'squat', NOW + DAY)).focus.id, 'lean');
});
