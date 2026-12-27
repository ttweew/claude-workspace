// 專家評分（12/24）：評分檔（js/data/ratings.js）、專家和網站比（js/data/expert-report.js）；頁面在 tests/browser/rate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RATE_WORKOUTS, RATE_STANDARD, looksLikeRatings, rateChoices, rateName, ratingText, readRatings, shuffled, videoWho } from '../js/data/ratings.js';
import { agreement, alignMarks, expertReport, panelSays, sameReps } from '../js/data/expert-report.js';
import { trialVerdict } from '../js/data/trial-report.js';
import { analyzeOne } from '../js/data/report-core.js';
import { markRedos, setResult } from '../js/data/test-report.js';
import { percentText } from '../js/data/metrics.js';
import { FORM_RULES } from '../js/analysis/form.js';
import { examSet } from './exam-sets.mjs';

test('按得到哪些：做對、太淺、網站看得出來的每一種錯、其他錯；棒式沒有「一下」不能評', () => {
    assert.deepEqual([...RATE_WORKOUTS].sort(), ['lunge', 'pushup', 'squat']);
    for (const id of RATE_WORKOUTS) {
        const c = rateChoices(id);
        assert.deepEqual([c[0].id, c[1].id, c.at(-1).id], ['good', 'shallow', 'other']);
        for (const r of FORM_RULES[id]) assert.ok(c.some(x => x.id === r.id), id + ' ' + r.id);
        assert.ok(c.length <= 9, '鍵盤 1～9 按得到');
        assert.ok(RATE_STANDARD[id].startsWith('做對：'));
    }
    assert.equal(rateName('squat', 'lean'), '上身前傾');
    for (const bad of ['plank', 'free', 'constructor', '', null]) assert.deepEqual(rateChoices(bad), []);
    assert.equal(rateName('squat', 'constructor'), '');
});

test('rate.html 先寫好的標準（第一個動作：深蹲）和程式填的一樣', () => {
    const html = readFileSync(new URL('../rate.html', import.meta.url), 'utf8');
    assert.equal(html.match(/id="standard"[^>]*>([^<]+)</)[1], RATE_STANDARD[RATE_WORKOUTS[0]]);
});

test('看檔名是誰的第幾組：A1、a-3、代號有數字的、網站自己的檔名；看不出來就說看不出來', () => {
    const who = Object.fromEntries(['A1.mp4', 'a-3.MOV', 'C:\\影片\\B2.mp4', 'B2_1.mp4', 'B21.mov', 'test_D_squat_try3_20261230_101010.mp4', 'test_D_squat_heel_20261230_101010.mp4', 'IMG_1234.MOV', 'A4.mp4', '前測.mp4', '.mp4', ''].map(n => [n, videoWho(n) && videoWho(n).subject + videoWho(n).trial]));
    assert.deepEqual(who, { 'A1.mp4': 'A1', 'a-3.MOV': 'A3', 'C:\\影片\\B2.mp4': 'B2', 'B2_1.mp4': 'B21', 'B21.mov': 'B21', 'test_D_squat_try3_20261230_101010.mp4': 'D3', 'test_D_squat_heel_20261230_101010.mp4': null, 'IMG_1234.MOV': null, 'A4.mp4': null, '前測.mp4': null, '.mp4': null, '': null });
});

test('每位專家看的順序不一樣，同一位每次都一樣，每一段剛好一次', () => {
    const a = shuffled(16, 'T1'), b = shuffled(16, 'T2');
    assert.deepEqual(a, shuffled(16, 'T1'));
    assert.notDeepEqual(a, b);
    for (const list of [a, b]) {
        assert.deepEqual([...list].sort((x, y) => x - y), Array.from({ length: 16 }, (_, i) => i));
        assert.notDeepEqual(list, [...list].sort((x, y) => x - y));
    }
    assert.deepEqual(shuffled(1, 'T1'), [0]);
});

test('評分檔：存了讀回來一樣；被改過的不收，說得出哪裡不對', () => {
    const videos = [{ name: 'A1.mp4', size: 100, marks: [{ t: 8.123, label: 'lean' }, { t: 4, label: 'good' }] }];
    const text = ratingText({ rater: 'T1', workout: 'squat', videos });
    assert.ok(looksLikeRatings(text));
    assert.ok(!looksLikeRatings('{"format":"ai-sport-pose"}'));
    const back = readRatings(text);
    assert.deepEqual([back.rater, back.workout, back.videos[0].marks, back.videos[0].who], ['T1', 'squat', [{ t: 4, label: 'good' }, { t: 8.12, label: 'lean' }], { subject: 'A', trial: 1 }]);
    const change = f => { const d = JSON.parse(text); f(d); return JSON.stringify(d); };
    for (const [bad, why] of [
        ['{壞掉', /不完整/], ['null', /格式/], [change(d => { d.format = 'x'; }), /格式/], [change(d => { d.rater = '<b>'; }), /代號/], [change(d => { d.rater = 't1'; }), /代號/],
        [change(d => { d.workout = 'constructor'; }), /動作/], [change(d => { d.workout = 'plank'; }), /動作/], [change(d => { d.videos = []; }), /沒有影片/],
        [change(d => { d.videos[0].name = 5; }), /一段影片/], [change(d => { d.videos[0].marks[0].label = '__proto__'; }), /有一下/],
        [change(d => { d.videos[0].marks[0].t = -1; }), /有一下/], [change(d => { d.videos[0].marks[0].t = '4'; }), /有一下/], [change(d => { d.videos[0].marks = Array(300).fill({ t: 1, label: 'good' }); }), /一段影片/]
    ]) assert.throws(() => readRatings(bad), why, bad.slice(0, 80));
});

test('專家按的和網站數到的對起來：影片比較早開始、按得慢一點、漏按、多按、網站漏數', () => {
    const ends = [3, 6, 9.2, 12, 15.4, 18, 21, 24.1, 27, 30];
    const late = [0.4, 0.9, 0.3, 0.7, 1, 0.5, 0.2, 0.8, 0.6, 0.4], press = ends.map((t, i) => t + 12.5 + late[i]);
    const all = ends.map((_, i) => i);
    assert.deepEqual(alignMarks(press, ends), all);
    // 專家漏按第 4 下：那一下對不到，後面的不會跟著錯
    assert.deepEqual(alignMarks(press.filter((_, i) => i !== 3), ends), [0, 1, 2, null, 3, 4, 5, 6, 7, 8]);
    // 網站漏數第 1 下
    assert.deepEqual(alignMarks(press, ends.slice(1)), all.slice(1));
    // 專家多按一下（按錯沒取消）
    assert.deepEqual(alignMarks([...press.slice(0, 5), press[4] + 1.4, ...press.slice(5)], ends), [0, 1, 2, 3, 4, 6, 7, 8, 9, 10]);
    // 漏按第 4 下、第 7 下又多按一次：一樣是 10 個，照順序對的話中間 4 下都會錯開（12/27）
    assert.deepEqual(alignMarks([...press.slice(0, 3), ...press.slice(4, 7), press[6] + 1.4, ...press.slice(7)], ends), [0, 1, 2, null, 3, 4, 5, 7, 8, 9]);
    // 影片比網站晚開始也一樣
    assert.deepEqual(alignMarks(press.map(t => t - 20), ends), all);
    assert.deepEqual(alignMarks([], ends), ends.map(() => null));
    assert.deepEqual(alignMarks([5, 8], []), []);
});

test('專家彼此先對起來（同一段影片）：漏按、多按都不影響別的；一個人多按的不算有這一下；每一下一樣長也不會整排錯開', () => {
    const at = Array.from({ length: 10 }, (_, i) => 4 + i * 3), marks = (times, wrong = []) => times.map((t, i) => ({ t, label: wrong.includes(i) ? 'shallow' : 'good' }));
    const slow = at.map(t => t + 0.8);
    // T2 漏按最後一下（剛好等距，整排往後錯一下也對得起來）、T3 第 5 下不小心多按一次
    const reps = sameReps([{ rater: 'T1', marks: marks(at, [0, 9]) }, { rater: 'T2', marks: marks(slow.slice(0, 9), [0]) }, { rater: 'T3', marks: marks([...at.slice(0, 5), at[4] + 1, ...at.slice(5)], [0, 1]) }]);
    assert.equal(reps.length, 10);
    assert.deepEqual(reps.map(x => x.panel), [false, true, true, true, true, true, true, true, true, null], '第 1 下三位都說錯；最後一下一個說對、一個說錯，算不出來');
    assert.deepEqual(reps.map(x => Object.keys(x.says).length), [3, 3, 3, 3, 3, 3, 3, 3, 3, 2]);
    // 三位各漏一下（都不一樣）：每一下都還有兩位按，10 下都在
    const lost = (rater, i) => ({ rater, marks: marks(at.filter((_, k) => k !== i)) });
    assert.deepEqual(sameReps([lost('T1', 2), lost('T2', 5), lost('T3', 9)]).map(x => x.t), at);
    // 兩位都沒按的那一下：不算
    assert.equal(sameReps([{ rater: 'T1', marks: marks(at) }, lost('T2', 4), lost('T3', 4)]).length, 9);
    // 按錯又馬上按對：看後面那個
    assert.deepEqual(sameReps([{ rater: 'T1', marks: [{ t: 4, label: 'good' }, { t: 4.6, label: 'heel' }, { t: 7, label: 'good' }, { t: 10, label: 'good' }] }]).map(x => x.panel), [false, true, true]);
    assert.deepEqual(sameReps([]), []);
    assert.deepEqual(sameReps([{ rater: 'T1', marks: marks([5], [0]) }]), [{ t: 5, says: { T1: false }, panel: false }]);
});

test('一致程度（kappa）：和教科書的例子一樣；兩邊都只按一種時算不出來；過半數怎麼算', () => {
    const many = (n, pair) => Array.from({ length: n }, () => pair);
    // 20 下都說對、15 下都說錯、5＋10 下不一樣：一樣 70%、kappa 0.4
    const r = agreement([...many(20, [true, true]), ...many(5, [true, false]), ...many(10, [false, true]), ...many(15, [false, false])]);
    assert.deepEqual([r.n, r.same, Math.round(r.kappa * 1000) / 1000], [50, 0.7, 0.4]);
    assert.equal(agreement(many(9, [true, true])).kappa, null, '全部都說做對：看不出是真的一致還是都亂按');
    assert.deepEqual(agreement([]), { n: 0, same: null, kappa: null });
    // 大部分做對時，都亂按「做對」也有九成一樣，kappa 卻是 0
    const lazy = agreement([...many(18, [true, true]), ...many(2, [true, false])]);
    assert.ok(lazy.same === 0.9 && Math.abs(lazy.kappa) < 1e-9);
    assert.deepEqual([[true, true, false], [true, false], [false], [], [false, true, false]].map(panelSays), [true, null, false, null, false]);
});

test('從錄製檔和三位專家的評分檔算到結論：和網站比、專家彼此比、專家看的「提示有沒有用」', async () => {
    const plan = [['A', true, 6, 1], ['B', false, 5, 5], ['C', false, 4, 4], ['D', true, 7, 2]], sets = [];
    for (const [s, coach, a, c] of plan) sets.push(examSet(s, 'try1', { wrong: a, minute: 1 }), examSet(s, 'try2', { wrong: 3, coach, minute: 2 }), examSet(s, 'try3', { wrong: c, minute: 3 }));
    const rows = [];
    for (const s of sets) { const r = await analyzeOne(s.text); rows.push(setResult(r.info, r.items, r.kind, r.startedAt, s.name, r.model, r.more)); }
    markRedos(rows);
    // 專家照真的對錯按；flip：第幾下和別人看法不同。影片比網站早 7 秒開始
    const file = (rater, flip = () => false) => readRatings(ratingText({ rater, workout: 'squat', videos: plan.flatMap(([s, , a, c]) => [[1, a], [3, c]].map(([trial, wrong]) => ({
        name: s + trial + '.mp4', size: 1, marks: rows.find(r => r.subject === s && r.trial === trial).reps.map((x, i) => ({ t: x.end + 7 + (i % 3) * 0.3, label: (i < wrong) !== flip(s, trial, i) ? 'lean' : 'good' }))
    }))) }));
    const r = expertReport([file('T1'), file('T2', (s, t, i) => i === 9), file('T3', (s, t, i) => t === 1 && i === 0)], rows);
    assert.deepEqual(r.raters, ['T1', 'T2', 'T3']);
    assert.equal(r.reps.length, 80);
    assert.deepEqual(r.between.map(b => [b.a + b.b, b.n, Math.round(b.same * 80)]), [['T1T2', 80, 72], ['T1T3', 80, 76], ['T2T3', 80, 68]]);
    // 過半數就是真的對錯；網站也都看對了
    assert.deepEqual([r.site.n, r.site.same, r.site.kappa, r.site.counts], [80, 1, 1, { tp: 34, fn: 0, fp: 0, tn: 46 }]);
    assert.deepEqual(r.trial.groups.map(g => g.shares.map(x => (x === null ? null : Math.round(x * 100)))), [[35, null, 85], [55, null, 55]]);
    assert.equal(trialVerdict(r.trial, percentText).head, '有提示的人多進步 50 個百分點，但是人還太少');
    assert.deepEqual(r.missing, []);
    assert.deepEqual([r.missed, r.extra], [0, 0]);
    // 網站漏數 A 第 1 組的 3 下（太淺）：專家看的下數、結論都不變，只有和網站比的少 3 下，而且寫出來（12/27，以前這 3 下直接不見）
    const three = [file('T1'), file('T2', (s, t, i) => i === 9), file('T3', (s, t, i) => t === 1 && i === 0)];
    const blind = rows.map(x => (x.subject === 'A' && x.trial === 1 ? { ...x, counted: 7, reps: x.reps.filter((_, i) => ![1, 3, 4].includes(i)) } : x)), less = expertReport(three, blind);
    assert.deepEqual([less.missed, less.extra, less.site.n, less.site.same], [3, 0, 77, 1]);
    assert.deepEqual(less.trial, r.trial);
    assert.deepEqual(less.between, r.between);
    // 前 5 下都太淺、每一下一樣長：專家按 10 下、網站數到後 5 下。沒有「有蹲下去但是沒算」的那幾下，會對到前 5 下（12/27）
    const low = await analyzeOne(examSet('E', 'try1', { low: 5, minute: 9 }).text), row = setResult(low.info, low.items, low.kind, low.startedAt, 'E', low.model, low.more);
    const e = readRatings(ratingText({ rater: 'T1', workout: 'squat', videos: [{ name: 'E1.mp4', size: 1, marks: Array.from({ length: 10 }, (_, i) => ({ t: 9 + i * 2.7, label: i < 5 ? 'shallow' : 'good' })) }] }));
    const shy = expertReport([e], [row]);
    assert.deepEqual([shy.missed, shy.extra, shy.site.n, shy.site.same], [5, 0, 5, 1]);
    assert.ok(expertReport([e], [{ ...row, reps: row.reps.filter(x => x.mark) }]).site.same < 1, '只給網站數到的：對錯了');
    // 網站多數一下（走開的時候）：專家沒按，不算進比例，也寫出來
    const walk = rows.map(x => (x.subject === 'B' && x.trial === 3 ? { ...x, counted: 11, reps: [...x.reps, { end: x.reps[9].end + 4, mark: 's' }] } : x)), more = expertReport(three, walk);
    assert.deepEqual([more.missed, more.extra, more.site.n, more.trial], [0, 1, 80, r.trial]);
    // 網站把一下說錯：算誤報
    const broken = rows.map(x => (x.subject === 'B' && x.trial === 3 ? { ...x, reps: x.reps.map((y, i) => (i === 9 ? { ...y, mark: 'c' } : y)) } : x));
    assert.deepEqual(expertReport([file('T1')], broken).site.counts, { tp: 34, fn: 0, fp: 1, tn: 45 });
    // 沒有錄製檔的影片、檔名看不出來的：說出來，不影響別的
    const extra = readRatings(ratingText({ rater: 'T1', workout: 'squat', videos: [{ name: 'Z1.mp4', size: 1, marks: [{ t: 1, label: 'good' }] }, { name: '影片.mp4', size: 1, marks: [{ t: 1, label: 'good' }] }] }));
    assert.deepEqual(expertReport([extra], rows).missing, ['T1 評的「Z1.mp4」：沒有受測者 Z 第 1 組的錄製檔', 'T1 評的「影片.mp4」：檔名看不出是誰的第幾組']);
    assert.equal(expertReport([], rows), null);
    // 同一位專家同一段影片評了兩次：用後來存的
    const whole = file('T1'), old = { ...file('T1', () => true), savedAt: 1 };
    assert.equal(expertReport([whole, old], rows).site.same, 1);
    // 分兩天評、每天下載一份：合起來和一次評完一樣（12/25 以前只認最後一份，第一天評的全部不見）
    const half = (from, subjects, savedAt) => ({ ...from, savedAt, videos: from.videos.filter(v => subjects.includes(v.who.subject)) });
    const once = expertReport([whole], rows), days = [half(whole, ['A', 'B'], 1), half(whole, ['C', 'D'], 2)];
    for (const files of [days, [...days].reverse()]) {
        const r2 = expertReport(files, rows);
        assert.deepEqual([r2.raters, r2.reps, r2.site, r2.missing], [['T1'], once.reps, once.site, []]);
    }
    // 第二天把 A 重評了一次：只有 A 用新的，其他段照舊
    const again = expertReport([half(whole, ['A', 'B', 'C', 'D'], 1), half(file('T1', s => s === 'A'), ['A'], 2)], rows);
    assert.deepEqual(again.reps.map(x => x.says.T1 === once.reps.find(y => y.subject === x.subject && y.trial === x.trial && y.n === x.n).says.T1), again.reps.map(x => x.subject !== 'A'));
    // 同一位專家評了另一個動作：不會把深蹲的蓋掉
    assert.deepEqual(expertReport([{ ...whole, savedAt: 1 }, { ...whole, savedAt: 2, workout: 'lunge' }], rows).reps, once.reps);
});
