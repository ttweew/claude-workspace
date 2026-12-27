// 疲勞分析（js/analysis/fatigue.js，10/28）：前段和後段比，門檻剛好、差一點；不夠 6 下、棒式；運動中的提醒只講一次
import test from 'node:test';
import assert from 'node:assert/strict';
import { fatigueOf, fatigueLine, fatigueNotes, fatigueSeries, FatigueWatch, FATIGUE } from '../js/analysis/fatigue.js';
import { repSeries } from '../js/analysis/rep-series.js';
import { summarize } from '../js/analysis/session.js';
import { shortFatigue } from '../js/analysis/score-card.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { parseRecording } from '../js/data/replay-core.js';
import { film, FRAME, hump, PHONES, squat } from './person.mjs';

// 一組深蹲：每一下 [最低角度, 秒數, 錯誤, 相似度, 這一下之前停了幾秒]，兩下之間平常隔 1 秒
function set(list) {
    let t = 0;
    return list.map(([min, sec, errors = [], similarity = 90, wait = 0]) => {
        t += wait;
        const r = { min, depth: min <= 90 ? 'good' : min <= 110 ? 'close' : 'shallow', start: t, end: t + sec, errors, similarity };
        t += sec + 1;
        return r;
    });
}
const steady = (n, min = 85, sec = 2) => Array.from({ length: n }, () => [min, sec]);
const of = items => fatigueOf(repSeries('squat', items));

test('一樣的速度、深度：差不多，沒有疲勞的跡象；10 下時前段第 1～3 下、後段第 8～10 下', () => {
    const f = of(set(steady(10)));
    assert.equal(f.enough, true);
    assert.deepEqual([f.front.from, f.front.to, f.back.from, f.back.to], [1, 3, 8, 10]);
    assert.deepEqual(f.signs, []);
    assert.equal(fatigueLine(f), '疲勞分析：前段（第 1～3 下）和後段（第 8～10 下）差不多，沒有看到疲勞的跡象');
});

test('變慢：後段的秒數剛好 1.5 倍算（2.0 → 3.0 秒）、2.9 秒不算', () => {
    const slow = sec => of(set([...steady(6), [85, sec], [85, sec], [85, sec]]));
    assert.deepEqual(slow(3).signs, [{ key: 'slower', text: '變慢 50%' }]);
    assert.deepEqual(slow(2.9).signs, []);
    // 1.4 × 1.5 在電腦裡是 2.0999…：後段 2.1 秒要算剛好 1.5 倍
    const f = of(set([[85, 1.4], [85, 1.4], [85, 1.4], ...steady(3), [85, 2.1], [85, 2.1], [85, 2.1]]));
    assert.equal(f.signs[0].key, 'slower');
    assert.equal(fatigueLine(slow(3)), '疲勞分析：後段（第 7～9 下）比前段（第 1～3 下）變慢 50%，可能累了');
});

test('變淺：後段的最低角度大 15° 算、14° 不算；變深不算', () => {
    const shallow = min => of(set([...steady(6), [min, 2], [min, 2], [min, 2]]));
    assert.deepEqual(shallow(100).signs, [{ key: 'shallower', text: '變淺 15°' }]);
    assert.deepEqual(shallow(99).signs, []);
    assert.deepEqual(shallow(60).signs, []);
});

test('錯誤變多：比例多一半、而且至少多 2 下；寫出後段最多的錯誤', () => {
    const errs = (...back) => of(set([...steady(6), ...back.map(e => [85, 2, e])]));
    assert.deepEqual(errs(['lean'], ['lean', 'heel'], []).signs, [{ key: 'errors', text: '錯誤變多（上身前傾）' }]);
    assert.deepEqual(errs(['lean'], [], []).signs, []);
    // 6 下時前後各 2 下：後段 1／2 下有錯誤（多 50%，但只多 1 下）不算
    assert.deepEqual(of(set([...steady(4), [85, 2, ['lean']], [85, 2]])).signs, []);
});

test('相似度掉 12 分算、11 分不算；有一段沒有相似度就不比', () => {
    const sim = s => of(set([...steady(6), [85, 2, [], s], [85, 2, [], s], [85, 2, [], s]]));
    assert.deepEqual(sim(78).signs, [{ key: 'similarity', text: '和示範動作的相似度掉 12 分' }]);
    assert.deepEqual(sim(79).signs, []);
    assert.deepEqual(sim(null).signs, []);
});

test('同時有好幾種跡象：照變慢、變淺、錯誤、相似度的順序寫', () => {
    const f = of(set([...steady(6), [105, 3.2, ['lean'], 70], [108, 3.4, ['lean'], 72], [110, 3, [], 74]]));
    // 後段 3 下有 2 下有錯誤、前段 0 下：也算錯誤變多
    assert.deepEqual(f.signs.map(s => s.key), ['slower', 'shallower', 'errors', 'similarity']);
    assert.equal(fatigueLine(f), '疲勞分析：後段（第 7～9 下）比前段（第 1～3 下）變慢 60%、變淺 23°、錯誤變多（上身前傾）、和示範動作的相似度掉 18 分，可能累了');
});

test('不夠 6 下：寫要做幾下；棒式、自由模式、沒有資料：不比', () => {
    const f = of(set(steady(5)));
    assert.deepEqual(f, { enough: false, count: 5, need: FATIGUE.MIN_REPS, rests: null });
    assert.equal(fatigueLine(f), '疲勞分析：做 6 下以上才比前段和後段（這次 5 下）');
    assert.equal(fatigueOf(repSeries('plank', [{ seconds: 30, errors: [] }])), null);
    assert.equal(fatigueOf(repSeries('free', set(steady(10)))), null);
    assert.equal(fatigueOf(null), null);
    assert.equal(fatigueLine(null), '');
});

test('被改壞的那一下不算進去，編號照原本的（和每一下的表格一樣）', () => {
    const items = set(steady(9));
    items[0].min = NaN;
    const f = of(items);
    // 剩 8 下：前後各 2 下，前段是第 2、3 下
    assert.deepEqual([f.front.from, f.front.to, f.back.from, f.back.to], [2, 3, 8, 9]);
});

test('運動中的提醒：越來越淺時講一次，之後不再講；新的一組重新算；變慢、錯誤變多不在運動中提醒', () => {
    const watch = new FatigueWatch();
    const items = set([...steady(6), [100, 3], [100, 3], [100, 3]]);
    // 做到第 6 下都正常
    for (let n = 1; n <= 6; n++) assert.equal(watch.check('squat', items.slice(0, n)), null, '第 ' + n + ' 下');
    // 第 7 下：前段（1、2）、後段（6、7）平均 93°，淺 8°、慢 25%，還不算
    assert.equal(watch.check('squat', items.slice(0, 7)), null);
    // 第 8 下：後段（7、8）100°，淺 15°（也慢 50%）→ 講變淺
    assert.equal(watch.check('squat', items.slice(0, 8)), 'shallower');
    assert.equal(watch.check('squat', items), null, '講過就不再講');
    watch.reset();
    assert.equal(watch.check('squat', items), 'shallower');
    // 只有變慢、錯誤變多：不在運動中提醒（節奏本來就會忽快忽慢；錯誤每一下本來就會講）
    assert.equal(new FatigueWatch().check('squat', set([...steady(6), [85, 3], [85, 3], [85, 3]])), null);
    assert.equal(new FatigueWatch().check('squat', set([...steady(6), [85, 2, ['lean']], [85, 2, ['lean']], [85, 2, ['lean']]])), null);
});

// ---------- 10/28 保養：極端情況（只做 1 下、做 100 下、中途停很久） ----------

test('只做 1 下：寫要做 6 下以上；沒有補充', () => {
    const f = of(set(steady(1)));
    assert.deepEqual(f, { enough: false, count: 1, need: 6, rests: null });
    assert.equal(fatigueLine(f), '疲勞分析：做 6 下以上才比前段和後段（這次 1 下）');
    assert.deepEqual(fatigueNotes(f), []);
});

test('做 100 下：前段第 1～33 下、後段第 68～100 下；做 1000 下時運動中的檢查也很快', () => {
    const f = of(set([...steady(50), ...Array.from({ length: 50 }, () => [105, 3.2])]));
    assert.deepEqual([f.front.from, f.front.to, f.back.from, f.back.to], [1, 33, 68, 100]);
    assert.deepEqual(f.signs.map(s => s.key), ['slower', 'shallower']);
    // 每一下做完都檢查一次（從頭算一遍）：做到第 1000 下時檢查一次的時間
    const items = set(steady(1000));
    const watch = new FatigueWatch();
    const t0 = performance.now();
    assert.equal(watch.check('squat', items), null);
    assert.ok(performance.now() - t0 < 50, '1000 下檢查一次 ' + (performance.now() - t0).toFixed(1) + ' 毫秒');
});

test('中途休息 30 秒以上：分開算，只比最長的一段；29 秒不算休息', () => {
    // 前 6 下、休息 40 秒（兩下之間本來就隔 1 秒＋多停 39 秒）、後 8 下（休息後的第 1 下是第 7 下）
    const rest = wait => set([...steady(6), [85, 2, [], 90, wait], ...steady(7)]);
    const f = of(rest(39));
    assert.deepEqual(f.rests, { count: 1, longest: 40, from: 7, to: 14 });
    assert.deepEqual([f.front.from, f.front.to, f.back.from, f.back.to], [7, 8, 13, 14]);
    assert.deepEqual(fatigueNotes(f), ['中途休息了 40 秒：休息前後分開算，只比連續做的第 7～14 下']);
    // 29 秒：一樣是同一組；30 秒算休息
    assert.equal(of(rest(28)).rests, null);
    assert.equal(of(rest(29)).rests.longest, 30);
    // 休息兩次：寫幾次、最久幾秒；一樣長的兩段取後面的
    const two = of(set([...steady(6), [85, 2, [], 90, 45], ...steady(5), [85, 2, [], 90, 59.7], ...steady(5)]));
    assert.deepEqual(two.rests, { count: 2, longest: 60, from: 13, to: 18 });
    assert.equal(fatigueNotes(two)[0], '中途休息了 2 次（最久 60 秒）：休息前後分開算，只比連續做的第 13～18 下');
});

test('中途休息、每一段都不到 6 下：寫最長的一段只有幾下（一樣長取後面的）', () => {
    const f = of(set([...steady(4), [85, 2, [], 90, 59], ...steady(3)]));
    assert.deepEqual(f, { enough: false, count: 4, need: 6, rests: { count: 1, longest: 60, from: 5, to: 8 } });
    assert.equal(fatigueLine(f), '疲勞分析：中途休息過，最長的一段只有 4 下（第 5～8 下），要連續做 6 下以上才比前段和後段');
    assert.deepEqual(fatigueNotes(f), []);
});

test('一下裡面停超過 10 秒（中途停住）：不算進每下幾秒，寫出來；不會變成「慢 900%」', () => {
    const f = of(set([...steady(8), [85, 40]]));
    assert.deepEqual(f.signs, []);
    assert.equal(f.back.seconds, 2);
    assert.deepEqual(f.back.paused, [{ n: 9, seconds: 40 }]);
    assert.deepEqual(fatigueNotes(f), ['第 9 下中途停住（40 秒），不算進每下幾秒']);
    // 10 秒還算一般的一下
    assert.deepEqual(of(set([...steady(8), [85, 10]])).back.paused, []);
    // 總結的「每下約幾秒」、圖的平均線也不算停住的那一下（同一個數字），每一下都停住時才全部算
    const items = set([...steady(8), [85, 40]]);
    assert.equal(summarize('squat', items, 0, 1).tempo, 2);
    assert.equal(repSeries('squat', items).tempo, 2);
    assert.equal(summarize('squat', set([[85, 20], [85, 30]]), 0, 1).tempo, 25);
    assert.equal(repSeries('squat', set([[85, 20], [85, 30]])).tempo, 25);
});

test('秒數被改壞的那一下：不知道停多久，不切開', () => {
    const items = set([...steady(6), [85, 2, [], 90, 59], ...steady(7)]);
    assert.equal(of(items).rests.longest, 60);
    items[6].start = 'x';
    assert.equal(of(items).rests, null);
});

test('運動中的提醒：休息過後重新算，休息後又越來越淺會再提醒一次', () => {
    const tiredSet = (wait = 0) => [[85, 2, [], 90, wait], ...steady(5), [100, 2], [100, 2], [100, 2]];
    const items = set([...tiredSet(), ...tiredSet(44)]);
    const watch = new FatigueWatch();
    const said = [];
    for (let n = 1; n <= items.length; n++) if (watch.check('squat', items.slice(0, n))) said.push(n);
    // 第 8 下（第一段）、第 17 下（休息後的第 8 下）
    assert.deepEqual(said, [8, 17]);
});

test('10/29 保養：中途停住的下數很多時只寫幾下、列前 5 下', () => {
    const f = of(set([...Array.from({ length: 6 }, () => [85, 20]), ...steady(6), ...Array.from({ length: 6 }, () => [85, 30])]));
    assert.deepEqual(fatigueNotes(f), ['12 下中途停住（第 1 下、第 2 下、第 3 下、第 4 下、第 5 下⋯），不算進每下幾秒']);
});

// ---------- 12/27：隔多久做一下、面對手機、做得更深（docs/fatigue.md） ----------
// 面對手機數的深蹲：每一下 [往下腿長的幾成, 秒數, 錯誤, 膝蓋打開幾 %, 這一下之前停了幾秒]
function frontSet(list) {
    let t = 0;
    return list.map(([down, sec, errors = [], knees = 130, wait = 0]) => {
        t += wait;
        const r = { min: null, depth: null, front: true, minRatio: 1 - down, start: t, end: t + sec, errors, knees, similarity: null };
        t += sec + 1;
        return r;
    });
}
const front = (n, down = 0.5, sec = 1.5) => Array.from({ length: n }, () => [down, sec]);
const fatigue = (workout, items) => fatigueOf(fatigueSeries(workout, items));

test('越隔越久才做下一下：每一下沒有變慢也看得出來；剛好 1.5 倍算；只停久一次不算（可能去擦汗）', () => {
    // 平常 3 秒做一下（2 秒＋停 1 秒）；後面每一下之前多停 wait 秒
    const wait = (sec, n = 3) => fatigue('squat', set([...steady(9 - n), ...Array.from({ length: n }, () => [85, 2, [], 90, sec])]));
    assert.deepEqual(wait(1.5).signs, [{ key: 'every', text: '越隔越久（3 秒做一下 → 4.5 秒）' }]);
    assert.deepEqual(wait(1.3).signs, []);
    assert.deepEqual(wait(20, 1).signs, [], '只有最後一下之前停 20 秒');
    assert.equal(fatigueLine(wait(1.5)), '疲勞分析：後段（第 7～9 下）比前段（第 1～3 下）越隔越久（3 秒做一下 → 4.5 秒），可能累了');
    assert.equal(shortFatigue(wait(1.5)), '越隔越久');
    // 有一下不知道什麼時候開始的：不比隔多久，其他的照比
    const broken = set(steady(9));
    broken[8].start = null;
    const f = fatigue('squat', broken);
    assert.deepEqual([f.front.every, f.back.every, f.signs.length], [null, null, 0]);
});

test('面對手機：沒有角度，看往下多少；剩八成算、正常做的（最少剩 87%）不算；以前整組都沒有分析', () => {
    const less = down => fatigue('squat', frontSet([...front(6), [down, 1.5], [down, 1.5], [down, 1.5]]));
    assert.equal(repSeries('squat', frontSet(front(9))), null, '圖表沒有角度可以畫');
    assert.deepEqual(less(0.4).signs, [{ key: 'shallower', text: '變淺 20%' }]);
    assert.deepEqual(less(0.41).signs, []);
    assert.deepEqual(less(0.5 * 0.87).signs, []);
    const f = less(0.35);
    assert.deepEqual([f.front.down, f.back.down, f.front.angle, f.back.angle, f.scale], [50, 35, null, null, '腿長']);
    assert.equal(fatigueLine(f), '疲勞分析：後段（第 7～9 下）比前段（第 1～3 下）變淺 30%，可能累了');
    assert.equal(fatigue('pushup', frontSet(front(9))).scale, '手臂長');
    // 變慢、膝蓋內夾變多：一樣看得出來
    assert.deepEqual(fatigue('squat', frontSet([...front(6), ...front(3, 0.5, 2.3)])).signs.map(s => s.key), ['slower']);
    assert.deepEqual(fatigue('squat', frontSet([...front(6), [0.5, 1.5, ['cave']], [0.5, 1.5, ['cave']], [0.5, 1.5, ['cave']]])).signs, [{ key: 'errors', text: '錯誤變多（膝蓋內夾）' }]);
    // 運動中也會提醒一次
    const watch = new FatigueWatch(), items = frontSet([...front(6), ...front(3, 0.3)]);
    assert.deepEqual(items.map((_, i) => watch.check('squat', items.slice(0, i + 1))).filter(Boolean), ['shallower']);
});

test('做得更深時，變慢、隔比較久都是應該的，不算累；一樣深才算', () => {
    const later = (min, sec, wait) => fatigue('squat', set([...steady(6, 110, 1), ...Array.from({ length: 3 }, () => [min, sec, [], 90, wait])]));
    assert.deepEqual(later(110, 1.6, 1).signs.map(s => s.key), ['slower', 'every']);
    assert.deepEqual(later(95, 1.6, 1).signs, []);
    assert.deepEqual(later(96, 1.6, 1).signs.map(s => s.key), ['slower', 'every'], '只深 14° 不算比較深');
    assert.deepEqual(fatigue('squat', frontSet([...front(6, 0.4), ...front(3, 0.5, 2.5)])).signs, []);
});

test('一半面對手機、一半側面：深度、錯誤不能比（面對手機沒有判斷上身和腳跟），秒數照比', () => {
    const mixed = (a, b) => { let t = 0; return [...a, ...b].map(r => ({ ...r, end: (t += 3) + (r.end - r.start), start: t })); };
    const lunges = frontSet(front(5).map(r => [...r, [], null]));      // 弓箭步面對手機時不看膝蓋
    const f = fatigue('lunge', mixed(lunges, set(Array.from({ length: 5 }, () => [95, 1.5, ['lean']]))));
    assert.deepEqual([f.front.judged, f.back.judged, f.front.angle, f.back.down], [false, true, null, null]);
    assert.deepEqual(f.signs, [], '前段沒判斷錯誤，不能說錯誤變多');
    assert.deepEqual(fatigue('lunge', mixed(lunges, set(Array.from({ length: 5 }, () => [95, 2.4])))).signs.map(s => s.key), ['slower']);
});

test('要比的每一下：有角度的和圖表同一套；棒式、自由模式、壞掉的資料不會出錯', () => {
    const items = set(steady(8));
    assert.deepEqual(fatigueSeries('squat', items).reps, repSeries('squat', items).reps);
    for (const [w, list] of [['plank', [{ seconds: 30, errors: [], front: true, start: 0, end: 30 }]], ['free', items], ['constructor', items], [null, items], ['squat', null], ['squat', []], ['squat', [null, {}, { front: true }, { front: true, start: 3, end: 1 }]]]) assert.equal(fatigueSeries(w, list), null);
    const odd = fatigueSeries('squat', [{ front: true, start: 0, end: 1, minRatio: 7, errors: 'x' }]);
    assert.deepEqual([odd.reps[0].down, odd.reps[0].errors, odd.reps[0].judged], [null, [], false]);
});

test('模擬的人從頭走一遍：面對手機、側面，正常做 10 下不說累，越蹲越淺、越停越久看得出來', () => {
    let seed = 900;
    const run = (yaw, reps) => {
        const at = knee => ({ pose: squat({ knee }), x: 0, z: 2.6, yaw }), script = [[1.5, () => at(176)], ...reps.flatMap(([knee, sec, wait]) => [[wait, () => at(176)], [sec, u => at(176 - (176 - knee) * hump(u))]]), [1, () => at(176)]];
        const { frames } = parseRecording(JSON.stringify(film(script, PHONES.桌上, { fps: 15, seed: seed++, workout: 'squat' }))), pipe = new PosePipeline(), tracker = new WorkoutTracker('squat');
        for (const f of frames) tracker.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t);
        return { n: tracker.items.length, front: tracker.items.filter(r => r.front).length, signs: fatigue('squat', tracker.items).signs.map(s => s.key) };
    };
    const same = Array.from({ length: 10 }, () => [80, 2, 0.6]), tired = [...same.slice(0, 6), ...Array.from({ length: 4 }, () => [112, 2, 2.4])];
    for (const yaw of [90, 0]) {
        const fine = run(yaw, same), late = run(yaw, tired);
        assert.deepEqual([fine.n, fine.front, fine.signs], [10, yaw === 90 ? 10 : 0, []], yaw + '°');
        assert.equal(late.n, 10, yaw + '°');
        assert.ok(late.signs.includes('shallower') && late.signs.includes('every'), yaw + '°：' + late.signs);
    }
});
