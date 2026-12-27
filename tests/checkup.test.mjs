// 2 分鐘動作體檢（js/analysis/checkup.js，12/24）：四項怎麼量、好不好、先練哪一個、和上次比；畫面在 tests/browser/checkup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const { canPlan, CHANGE, CHECK, CheckRun, checkFocus, cleanCheck, clearChecks, firstFix, homeLine, loadChecks, measure, missing, RETEST_DAYS, rowNews, saveCheck, verdict } = await import('../js/analysis/checkup.js');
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

// 12/27：以前膝蓋彎到 100～126° 的人，面對手機每一下都被說「面對手機做才算」；再淺一點的連一句話都沒有，一直停在第 1、2 項
test('蹲得很淺的人也走得完：每一下都算做了一下，深度照實寫，看不出膝蓋的說為什麼；接著可以開始課表', () => {
    // 再淺的（桌上 134°、椅子上 140°）有幾下完全看不出來，靠「停住了」那一條
    for (const [phone, deep] of [100, 102, 106, 108, 112, 120, 128].flatMap(d => [['椅子上', d], ['桌上', d]]).concat([['椅子上', 134]])) {
        const at = phone + '、膝蓋 ' + deep + '°', r = runCheck(checkScript({ deep }), PHONES[phone]);
        assert.deepEqual([r.run.finished, r.said, r.at.length], [true, [], 4], at);
        assert.ok(r.at[3] <= 120, at + '：' + r.at.join('、') + ' 秒');
        const { depth, knees } = r.run.rows;
        assert.deepEqual([depth.n, depth.good, verdict('depth', depth).level, verdict('depth', depth).fix.id], [5, 0, 'work', 'depth'], at);
        assert.ok(depth.level > (deep - 90) * 0.8, at + '：大腿差 ' + depth.level + '°');      // 膝蓋越直，大腿離水平越遠
        assert.equal(knees.n + knees.shy >= 5 || knees.n === 5, true, at);
        if (deep < 112) continue;
        const v = verdict('knees', knees);
        assert.deepEqual([v.level, v.value, v.note], ['none', '蹲得太淺，看不出來', '再低一點，才看得到膝蓋有沒有往內夾'], at);
        assert.deepEqual([missing(r.run.rows), canPlan(r.run.rows), firstFix(r.run.rows).id], [1, true, 'depth'], at + '：馬上再測還是一樣，先去練');
    }
});

test('接著開始課表，還是再測一次：四項都量到，或沒量到的都是蹲太淺、而且知道先練什麼', () => {
    assert.equal(canPlan(GOOD), true);
    assert.equal(canPlan({ ...GOOD, core: undefined }), false, '有一項跳過');
    assert.equal(canPlan({ ...GOOD, knees: { n: 0, cave: 0 } }), false, '沒有正對手機');
    assert.equal(canPlan({ ...GOOD, knees: { n: 0, cave: 0, shy: 5 } }), false, '側面都到位、面對手機才蹲得淺：不知道先練什麼');
    assert.equal(canPlan({ ...GOOD, depth: { n: 5, good: 0, level: 40, errors: {} }, knees: { n: 1, cave: 0, shy: 4 } }), true);
    assert.equal(verdict('sides', { n: 2, errors: {}, shy: 4 }).value, '蹲得太淺，看不出來');
});

test('弓箭步：一直用同一隻腳的人，做滿 6 下請他再各做 1 下，8 下就換下一項；左右各看到 2 下就比得出來', () => {
    const same = runCheck(checkScript({ legs: 'LLLLLLLL' }), PHONES.桌上);
    assert.deepEqual([same.run.finished, same.said, same.run.rows.sides.n, verdict('sides', same.run.rows.sides).value], [true, ['左右腳再各 1 下'], 8, '看不出來']);
    const more = runCheck(checkScript({ legs: 'LLLLLLRR', weak: 0.12 }), PHONES.桌上);
    assert.deepEqual([more.said, more.run.rows.sides.right.n, verdict('sides', more.run.rows.sides).value], [['左右腳再各 1 下'], 2, '右腳在前比較淺']);
    assert.deepEqual(runCheck(checkScript({ legs: 'LLLLRR' }), PHONES.桌上).said, [], '4 下、2 下就夠了');
    // 右腳特別弱，那幾下太淺、平常不算：一起比，不是「看不出來」
    const good = { lead: 'LEFT', drop: 40, errors: [] }, low = { lead: 'RIGHT', drop: 12 };
    const row = measure('sides', [good, good, good], [low, low, low]);
    assert.deepEqual([row.n, row.shy, verdict('sides', row).value, verdict('sides', row).note], [6, 3, '右腳在前比較淺', '只有另一邊的 30%']);
    const run = Object.assign(new CheckRun(), { index: 2 });
    for (const r of [low, low, low]) assert.equal(run.miss(r), '');
    assert.deepEqual([run.reached('lunge', 2, [good, good]), run.reached('lunge', 3, [good, good, good])], [false, true]);
});

test('站錯邊講了五次還是不對：換下一項，寫看不清楚，不是「這次沒做」', () => {
    // 一直側面做：第 2 項每一下都不是面對手機
    const { run, said } = runCheck(checkScript({ wrong: 5, cave: [] }), PHONES.桌上);
    assert.deepEqual(said, Array(5).fill('面對手機做才算'));
    assert.deepEqual([run.finished, verdict('knees', run.rows.knees).value, missing(run.rows)], [true, '看不清楚', 1]);
    // 側面、只蹲一點點（平常不算一下的）也一樣
    const high = runCheck(checkScript({ wrong: 5, cave: [], deep: 138 }), PHONES.桌上);
    assert.deepEqual([high.said, high.run.rows.depth.n, verdict('knees', high.run.rows.knees).value], [Array(5).fill('面對手機做才算'), 5, '看不清楚']);
});

test('停住了：夠的話 10 秒就換下一項；不夠的每 20 秒再講一次，講兩次還是沒有動靜就先跳過；看不到人、正在撐的時候不催', () => {
    // 每 0.5 秒一格；seen、busy 可以是時間的函式
    const wait = (run, sec, count, { seen = true, busy = false, from = 0 } = {}) => {
        const out = [], at = (v, t) => (typeof v === 'function' ? v(t) : v);
        for (let t = from; t <= from + sec; t += 0.5) {
            const r = run.idle(t * 1000, at(seen, t), at(busy, t), count);
            if (r) { out.push([t - from, r.next ? '換' : r.say]); if (r.next) break; }
        }
        return out;
    };
    const at = (index, more = {}) => Object.assign(new CheckRun(), { index, introduced: true, ...more });
    assert.deepEqual(wait(at(0), 100, 0), [[20, '側面深蹲 5 下'], [40, '側面深蹲 5 下'], [60, '換']]);
    assert.deepEqual(wait(at(0), 100, 2), [[20, '再 3 下'], [40, '再 3 下'], [60, '換']]);
    assert.deepEqual(wait(at(0), 100, 4), [[10, '換']], '已經看得出來了，不用做滿');
    assert.deepEqual(wait(at(2), 100, 5), [[20, '再 1 下'], [40, '再 1 下'], [60, '換']]);
    assert.deepEqual(wait(at(2), 100, 6), [[10, '換']]);
    assert.deepEqual(wait(at(0, { introduced: false }), 100, 0), [], '還沒講要做什麼');
    assert.deepEqual(wait(at(0), 100, 0, { seen: false }), [], '看不到人：等他回來');
    assert.deepEqual(wait(at(0), 100, 0, { seen: t => t !== 15 }), [[35, '側面深蹲 5 下'], [55, '側面深蹲 5 下'], [75, '換']], '離開一下，重新算');
    assert.deepEqual(wait(at(0), 100, 4, { busy: t => t < 13 }), [[13, '換']], '做到一半不打斷');
    assert.deepEqual(wait(at(0), 100, 0, { busy: true }), [[60, '換']], '膝蓋一直微彎的人也不會等到永遠');
    // 切到別的 App 5 分鐘再回來：回來的第一格不能說他停了很久
    const away = at(0);
    wait(away, 5, 3);
    assert.deepEqual(wait(away, 30, 3, { from: 305 }), [[10, '換']]);
    // 棒式：還沒趴好就再講一次；正在撐不催；撐不到 3 秒就下來的，10 秒後看結果
    assert.deepEqual(wait(at(3), 50, 0), [[20, '棒式 30 秒，撐不住就停'], [40, '棒式 30 秒，撐不住就停']]);
    assert.deepEqual(wait(at(3), 200, 0, { busy: true }), []);
    assert.deepEqual(wait(at(3), 100, 1), [[10, '換']]);
    // 做完一下：重新算、重新講
    const run = at(0);
    wait(run, 45, 0);
    assert.deepEqual(wait(run, 30, 1, { from: 46 }), [[20, '再 4 下']]);
    // 換到下一項也是
    run.advance(80000);
    assert.deepEqual(wait(run, 25, 0, { from: 80 }), [[20, '面對手機深蹲 5 下']]);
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
    // 蹲得太淺的幾下（12/27）：是數字才留
    const shy = v => cleanCheck({ date: 1, rows: { knees: { n: 1, cave: 0, shy: v } } }).rows.knees;
    assert.deepEqual([shy(4), shy(0), shy('x'), shy(-1), shy(1e9)], [{ n: 1, cave: 0, shy: 4 }, ...Array(4).fill({ n: 1, cave: 0 })]);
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
