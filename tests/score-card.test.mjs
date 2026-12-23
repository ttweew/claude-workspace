// 成績單要寫的東西（js/analysis/score-card.js）、「下次先改這一件事」（coach.js 的 topFix）（第二輪打磨 1，12/22）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markOf, marksOf, savedMarks, savedScore, bigText, goalState, tiles, news, whenText, lastedText, ringPaths, ringPlan, legend, shortScore, shortFatigue, shortFluency, shortStability, shortAi, bestBefore, setText } from '../js/analysis/score-card.js';
import { coachFacts, topFix, fixedAdvice } from '../js/analysis/coach.js';
import { summarize, validSession, compare } from '../js/analysis/session.js';
import { setNumber } from '../js/analysis/set-number.js';
import { repSeries } from '../js/analysis/rep-series.js';

const START = new Date(2026, 11, 22, 8, 15).getTime();
// 一組：每一下 [最低角度, 深度, 錯誤]；每下 2.3 秒
const set = list => list.map(([min, depth, errors = []], i) => ({ n: i + 1, min, depth, errors, start: i * 3, end: i * 3 + 2.3, bottom: i * 3 + 1, similarity: 96 }));
const TEN = set([[84, 'good'], [86, 'good'], [88, 'good'], [85, 'good'], [92, 'close'], [89, 'good'], [104, 'close', ['heel']], [96, 'close', ['heel']], [90, 'good'], [87, 'good']]);
const sum = (items, id = 'squat', minutes = 1.2) => summarize(id, items, START, START + minutes * 60000);
const fix = (items, id = 'squat') => topFix(coachFacts(sum(items, id), repSeries(id, items)), items);

test('圓環一格一下：做對、再改一點、太淺、正面數的；到位但有錯誤的算「再改一點」（和運動中每一下的提示同色）', () => {
    assert.equal(marksOf('squat', TEN), 'ggggcgccgg');
    assert.equal(markOf('squat', { depth: 'good', errors: ['lean'] }), 'c');
    assert.equal(markOf('squat', { depth: 'shallow', errors: [] }), 's');
    assert.equal(markOf('squat', { front: true, errors: [] }), 'f');
    assert.equal(marksOf('plank', [{ seconds: 26, errors: [] }, { seconds: 14, errors: ['sag'] }]), 'gc');
    assert.deepEqual(legend('ggggcgccgg', '下'), [{ cls: 'good', text: '做對 7 下' }, { cls: 'close', text: '再改一點 3 下' }]);
});

test('圓環的路徑：格數對、都在圓上、不互相疊到；一下是一整圈、一百下也畫得出來', () => {
    const o = { cx: 100, cy: 100, r: 80 };
    for (const n of [1, 2, 3, 10, 47, 100, 550]) {
        const paths = ringPaths(n, o);
        assert.equal(paths.length, n);
        for (const d of paths) {
            assert.ok(!/NaN|Infinity/.test(d), d);
            const pts = [...d.matchAll(/(?:M|1 )(\d+\.\d+) (\d+\.\d+)/g)].map(m => [Number(m[1]), Number(m[2])]);
            for (const [x, y] of pts) assert.ok(Math.abs(Math.hypot(x - 100, y - 100) - 80) < 0.02, d);
        }
    }
    // 兩格：每一格不到半圈（不然會畫成另外一邊）；從正上方開始
    assert.match(ringPaths(2, o)[0], /A80 80 0 0 1/);
    assert.match(ringPaths(1, o)[0], /^M100\.00 20\.00/);
    assert.deepEqual(ringPaths(0, o), []);
});

test('大數字、目標、三格數字：計次和棒式', () => {
    const s = { ...sum(TEN), goal: 10 };
    assert.deepEqual(bigText(s), { value: '10', unit: '下' });
    assert.deepEqual(goalState(s), { done: true, text: '做到目標' });
    assert.deepEqual(goalState({ ...s, goal: 12 }), { done: false, text: '離目標還有 2 下' });
    assert.equal(goalState({ ...s, goal: undefined }), null);
    assert.equal(goalState({ ...s, goal: 'constructor' }), null);
    assert.deepEqual(tiles(s, 85), [{ value: '85', label: 'AI 評分' }, { value: '7／10', label: '蹲到位' }, { value: '2.3 秒', label: '每一下' }]);
    const plank = summarize('plank', [{ seconds: 26.8, errors: [] }, { seconds: 14.2, errors: ['sag'] }], START, START + 60000);
    assert.deepEqual(bigText(plank), { value: '0:26', unit: '' });
    assert.deepEqual(goalState({ ...plank, goal: 30 }), { done: false, text: '離目標還有 4 秒' });
    assert.deepEqual(tiles(plank, null), [{ value: '0:40', label: '總共撐了' }, { value: '2 次', label: '撐了幾次' }]);
});

test('圓環：還沒做到目標時，差幾下就空幾格；棒式是撐到目標的幾分之幾；以前的紀錄沒有每一下是一整圈灰的', () => {
    const s = sum(TEN);
    assert.deepEqual(ringPlan({ ...s, goal: 12 }, 'ggggcgccgg').cells, [...'ggggcgccgg', null, null]);
    assert.equal(ringPlan({ ...s, goal: 10 }, 'ggggcgccgg').cells.length, 10);
    assert.equal(ringPlan({ ...s, goal: 5 }, 'ggggcgccgg').cells.length, 10, '超過目標：做幾下就幾格');
    assert.deepEqual(ringPlan(s, null).cells, [null]);
    const plank = { workout: 'plank', count: 2, best: 24, total: 38, clean: 1, errors: {} };
    assert.deepEqual(ringPlan({ ...plank, goal: 30 }, 'gc'), { fill: 0.8, mark: 'g' });
    assert.equal(ringPlan({ ...plank, goal: 20 }, 'cc').fill, 1);
    assert.equal(ringPlan({ ...plank, goal: 20 }, 'cc').mark, 'c');
    assert.deepEqual(ringPlan(plank, 'gc').cells, ['g', 'c']);
    // 棒式只撐一次：「總共」「幾次」和大數字重複，換成身體晃動
    assert.deepEqual(tiles({ ...plank, count: 1 }, 92, '±0.8°'), [{ value: '92', label: 'AI 評分' }, { value: '±0.8°', label: '身體晃動' }]);
});

test('詳細分析每一列右邊的短字；沒有東西可以說就不出現', () => {
    assert.equal(shortFatigue(null), null);
    assert.equal(shortFatigue({ enough: false, count: 3 }), null);
    assert.equal(shortFatigue({ enough: true, signs: [] }), '沒有變差');
    assert.equal(shortFatigue({ enough: true, signs: [{ text: '錯誤變多（腳跟離地）' }, { text: '變慢 60%' }] }), '錯誤變多');
    assert.equal(shortFluency({ stalls: { list: [3] }, rhythm: { steady: true } }), '1 下卡住');
    assert.equal(shortFluency({ stalls: { list: [] }, rhythm: { steady: false } }), '忽快忽慢');
    assert.equal(shortFluency({ stalls: { list: [] }, rhythm: null }), '沒有卡住');
    assert.equal(shortFluency({ stalls: null, rhythm: null }), null);
    assert.equal(shortStability({ kind: 'reps', average: 1.6 }), '1.6%');
    assert.equal(shortStability({ kind: 'hold', sway: 0.8 }), '±0.8°');
    assert.equal(shortStability({ kind: 'reps', average: null }), null);
    const j = (label, rule) => ({ ai: { label }, rule });
    assert.equal(shortAi([j('good', 'good'), j('heel', 'good'), null], '下'), '2 下有 1 下不一樣');
    assert.equal(shortAi([j('good', 'good')], '下'), '和規則都一樣');
    assert.equal(shortAi([null], '下'), null);
});

test('全部是正面數的：沒有分數、沒有到位；一部分是正面數的：寫幾下', () => {
    const s = sum([1, 2, 3].map(n => ({ n, front: true, min: null, depth: null, errors: [], start: n * 3, end: n * 3 + 2 })));
    assert.deepEqual(tiles(s, null), [{ value: '2 秒', label: '每一下' }]);
    const mixed = sum([...TEN.slice(0, 2), { n: 3, front: true, min: null, depth: null, errors: [], start: 9, end: 11 }]);
    assert.deepEqual(tiles(mixed, 90).map(t => t.label), ['AI 評分', '蹲到位', '只數次數']);
});

test('和以前比：第一次、進步、目前最好、一樣多但分數高、退步；別的動作不拿來比', () => {
    // 都是改天做的：一筆比一筆晚一天
    let day = 0;
    const s = (count, extra = {}) => ({ ...sum(TEN), count, date: START - 86400000 * (100 - day++), ...extra }), last = (count, extra = {}) => ({ ...sum(TEN), count, date: START, ...extra });
    assert.deepEqual(news(s(10), []), { trend: 'first', record: false, text: '第一次做深蹲，下次就有得比了' });
    assert.equal(news(last(10), [{ ...s(20), workout: 'pushup' }]).trend, 'first');
    assert.deepEqual(news(last(10), [s(8)]), { trend: 'up', record: false, text: '比上次多 2 下' });
    assert.deepEqual(news(last(10), [s(9), s(8)]), { trend: 'up', record: true, text: '比上次多 2 下，是目前最多的一次' });
    assert.equal(news(last(10), [s(12), s(8)]).text, '比上次多 2 下');
    // 分數差不到 20 分可能只是誤差，不說進步（12/24，js/analysis/progress.js）
    assert.deepEqual(news(last(10, { score: 85 }), [s(10, { score: 65 })]), { trend: 'up', record: false, text: '和上次一樣 10 下，分數多 20 分' });
    assert.deepEqual(news(last(10, { score: 85 }), [s(10, { score: 66 })]), { trend: 'same', record: false, text: '和上次一樣 10 下' });
    assert.deepEqual(news(last(10, { score: 70 }), [s(10, { score: 80 })]), { trend: 'same', record: false, text: '和上次一樣 10 下' });
    assert.equal(news(last(7), [s(10)]).text, '比上次少 3 下');
    const plank = (best, days) => ({ workout: 'plank', count: 1, best, total: best, clean: 1, errors: {}, date: START - days * 86400000 });
    assert.equal(news(plank(31, 0), [plank(20, 2), plank(26, 1)]).text, '比上次多撐 5 秒，是目前最久的一次');
});

test('今天連著做的第幾組（12/24）：幾分鐘前剛做完的叫「上一組」，改天的叫「上次」；中間夾著別的動作也算，隔太久、紀錄壞掉不算', () => {
    const MIN = 60000, at = (min, count = 10, workout = 'squat') => ({ ...sum(TEN), workout, count, date: START + min * MIN, minutes: 1 });
    // 做 1 分鐘、休息 2 分鐘，做三組
    const sets = [at(0), at(3, 9), at(6, 8)];
    assert.deepEqual(sets.map((s, i) => setNumber(s, sets.slice(0, i))), [1, 2, 3]);
    assert.deepEqual([setText(sets[0], []), setText(sets[2], sets.slice(0, 2))], ['', '第 3 組']);
    assert.equal(news(sets[2], sets.slice(0, 2)).text, '比上一組少 1 下');
    assert.deepEqual(compare(sets[2], sets[1])[0], '比上一組少 1 下');
    // 智慧課表輪著做：中間夾著別的動作
    const round = [at(0), at(2, 8, 'pushup'), at(4, 10, 'lunge'), at(7)];
    assert.equal(setNumber(round[3], round.slice(0, 3)), 2);
    // 上一組做完 15 分鐘以內才算；上午一次、下午一次是兩回事
    assert.deepEqual([setNumber(at(16), [at(0)]), setNumber(at(16.1), [at(0)]), setNumber(at(300), [at(0)])], [2, 1, 1]);
    assert.equal(news(at(300, 12), [at(0)]).text, '比上次多 2 下');
    // 手機時間被調過（紀錄比較晚）、紀錄壞掉：當作第一組，不會出錯
    assert.deepEqual([setNumber(at(0), [at(50)]), setNumber(at(0), [null, 'x', { workout: 'squat' }]), setNumber(at(0), null)], [1, 1, 1]);
});

test('存在紀錄裡的圓環和分數：舊的紀錄沒有、被改過的對不起來都當作沒有，不會讓那一筆紀錄整個不能用', () => {
    const s = { ...sum(TEN), marks: marksOf('squat', TEN), score: 85 };
    assert.equal(savedMarks(s), 'ggggcgccgg');
    assert.equal(savedScore(s), 85);
    assert.ok(validSession(s));
    for (const marks of [undefined, 'ggg', 'gggggggggx', 5, null, '<img src=x>']) assert.equal(savedMarks({ ...s, marks }), null, String(marks));
    for (const score of [undefined, '85', 101, -1, 85.5, NaN, null]) assert.equal(savedScore({ ...s, score }), null, String(score));
    assert.equal(shortScore(s), '深蹲 10 下，85 分');
    assert.equal(shortScore({ ...s, score: undefined }), '深蹲 10 下');
    assert.equal(shortScore({ workout: 'constructor' }), '');
});

test('什麼時候做的：今天、昨天、更早（跨年要寫年）；做了多久', () => {
    const now = new Date(2026, 11, 22, 23, 50).getTime();
    assert.equal(whenText(START, now), '今天 08:15');
    assert.equal(whenText(new Date(2026, 11, 21, 23, 59).getTime(), new Date(2026, 11, 22, 0, 1).getTime()), '昨天 23:59');
    assert.equal(whenText(new Date(2026, 11, 14, 9, 5).getTime(), now), '12 月 14 日（一）09:05');
    assert.equal(whenText(new Date(2026, 11, 31, 9, 5).getTime(), new Date(2027, 0, 5).getTime()), '2026 年 12 月 31 日（四）09:05');
    assert.equal(lastedText(1.2), '做了 1 分 12 秒');
    assert.equal(lastedText(0.7), '做了 42 秒');
    assert.equal(lastedText(3), '做了 3 分鐘');
    for (const bad of [0, -1, NaN, undefined, '5', 0.001]) assert.equal(lastedText(bad), '');
});

test('下次先改這一件事：最常出現的錯誤，寫是第幾下；和教練建議的第一句是同一件事', () => {
    assert.deepEqual(fix(TEN), { kind: 'fix', title: '腳跟踩穩', why: '第 7、8 下：腳跟離地了，重心放在腳掌中間。', id: 'heel' });
    assert.match(fixedAdvice(coachFacts(sum(TEN), repSeries('squat', TEN)))[0], /^「腳跟離地」出現 2 下/);
    // 每一下都有、太多下寫不完
    const all = set(Array.from({ length: 4 }, () => [84, 'good', ['lean']]));
    assert.equal(fix(all).why, '每一下：上身太前傾，胸口挺起來。');
    const many = set(Array.from({ length: 12 }, (_, i) => [84, 'good', i >= 4 ? ['lean'] : []]));
    assert.equal(fix(many).why, '12 下裡有 8 下：上身太前傾，胸口挺起來。');
    // 以前的紀錄沒有每一下：一樣寫得出幾下
    assert.equal(topFix(coachFacts(sum(TEN), null)).why, '10 下裡有 2 下：腳跟離地了，重心放在腳掌中間。');
});

test('沒有錯誤：先看有沒有哪一下沒到位；全部都好就給一個小目標', () => {
    const three = set([[84, 'good'], [86, 'good'], [104, 'close'], [88, 'good'], [85, 'good']]);
    assert.deepEqual([fix(three).title, fix(three).kind], ['再蹲低一點', 'fix']);
    assert.match(fix(three).why, /^5 下裡有 1 下還沒到位。/);
    const good = set([[84, 'good'], [86, 'good'], [85, 'good']]);
    assert.deepEqual(fix(good), { kind: 'next', title: '做 4 下', why: '這組每一下都到位、沒有偵測到錯誤、和示範動作很像（相似 96%）。' });
    const plank = [{ seconds: 26.8, errors: [] }];
    assert.deepEqual(fix(plank, 'plank'), { kind: 'next', title: '撐到 30 秒', why: '最久撐了 0:26，每一次都沒有偵測到錯誤。' });
    assert.equal(topFix(null), null);
});

test('四個動作的每一種錯誤都有大字和一句說明，沒有空的、沒有 undefined', async () => {
    const { FORM_RULES } = await import('../js/analysis/form.js');
    for (const [id, rules] of Object.entries(FORM_RULES)) {
        for (const r of rules) {
            const items = id === 'plank' ? [{ seconds: 20, errors: [r.id] }, { seconds: 12, errors: [r.id] }] : set([[84, 'good', [r.id]], [84, 'good', [r.id]], [84, 'good']]);
            const f = fix(items, id);
            assert.ok(f && f.title && f.title.length <= 10 && !/undefined|null/.test(f.title + f.why), id + ' ' + r.id + ' ' + JSON.stringify(f));
        }
    }
});
