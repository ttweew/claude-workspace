// 測驗 1 分鐘（js/analysis/strict.js，12/24）：站好才倒數、不到位的不算、時間到就停、和上次比；畫面在 tests/browser/strict.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { canTest, minuteText, savedStrict, STRICT, strictNews, StrictRun, whyNot } from '../js/analysis/strict.js';
import { bigText, news, setText, tiles } from '../js/analysis/score-card.js';
import { compare, describe, previousOf } from '../js/analysis/session.js';
import { coachFacts, fixedAdvice, topFix } from '../js/analysis/coach.js';
import { lastBest } from '../js/analysis/sets.js';
import { suggestStep } from '../js/analysis/plan.js';
import { growthSeries, metricsOf } from '../js/analysis/growth.js';
import { HISTORY_HEAD, historyRow } from '../js/data/history-csv.js';
import { coachPrompt } from '../js/cloud/ai-coach.js';
import { cardPlan } from '../js/analysis/share-card.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { cloudSession } from '../js/cloud/sync.js';
import { film, FRAME, PHONES, session } from './person.mjs';

const good = { depth: 'good', errors: [], start: 10 };

test('一下一下的動作才能考；棒式、自由模式、不認得的不行', () => {
    assert.deepEqual(['squat', 'pushup', 'lunge', 'plank', 'free', 'constructor', '', null].map(canTest), [true, true, true, false, false, false, false, false]);
});

test('算不算和成績單的綠色一樣：要到位、不能有錯；不算的說得出為什麼', () => {
    assert.equal(whyNot('squat', good), null);
    assert.deepEqual(whyNot('squat', { ...good, depth: 'close' }), { id: 'depth', say: '不夠低' });
    assert.deepEqual(whyNot('pushup', { ...good, depth: 'shallow' }), { id: 'depth', say: '不夠低' });
    assert.deepEqual(whyNot('squat', { ...good, errors: ['lean'] }), { id: 'lean', say: '上身前傾' });
    // 又淺又前傾：先說做錯的（改好了自然蹲得下去）
    assert.equal(whyNot('squat', { ...good, depth: 'shallow', errors: ['heel'] }).say, '腳跟離地');
    // 面對手機：看不到姿勢，不能說做對；看得到膝蓋內夾就說內夾
    assert.equal(whyNot('squat', { front: true, depth: null, errors: [] }).id, 'unseen');
    assert.equal(whyNot('squat', { front: true, depth: null, errors: [], knees: 120 }).id, 'unseen', '膝蓋沒有內夾，但是不知道蹲多深');
    assert.equal(whyNot('squat', { front: true, depth: null, errors: ['cave'], knees: 70 }).say, '膝蓋內夾');
});

test('流程：站好 0.8 秒才倒數，倒數中走掉要重來；考 60 秒，剩 10 秒、最後 3 秒提醒，時間到講合格幾下', () => {
    const r = new StrictRun('squat');
    assert.deepEqual([r.tick(0, false), r.tick(100, true), r.tick(500, false), r.tick(600, true), r.tick(1300, true)], [null, null, null, null, null], '中間晃了一下，重新算');
    assert.equal(r.tick(1400, true), 'count');
    // 倒數中：偶爾一兩格看不到不算，離開半秒才重來
    assert.deepEqual([r.tick(1500, false), r.tick(1700, true), r.tick(1800, false), r.tick(2200, false)], [null, null, null, null]);
    assert.equal(r.tick(2300, false), 'cancel');
    assert.equal(r.phase, 'wait');
    r.tick(3000, true);
    assert.equal(r.tick(3800, true), 'count');
    assert.equal(r.left(5000), 60, '還沒開始：寫 60 秒');
    r.go(6800);
    const calls = [];
    for (let t = 6800; t <= 68000; t += 40) { const c = r.tick(t, true); if (c) calls.push([c.kind, c.text, Math.round((t - 6800) / 1000)]); }
    assert.deepEqual(calls, [['warn', '剩 10 秒', 50], ['tick', '3', 57], ['tick', '2', 58], ['tick', '1', 59], ['end', '時間到，合格 0 下', 60]]);
    assert.equal(r.phase, 'done');
    assert.equal(r.left(70000), 0);
});

test('開始以前就蹲下去的、時間到以後才站起來的不看；考試中每一下算不算分開記', () => {
    const r = new StrictRun('squat');
    assert.equal(r.covers({ start: 5 }), false, '還沒開始');
    r.go(10000);
    assert.equal(r.covers({ start: 9.9 }), false);
    assert.equal(r.covers({ start: 10 }), true);
    assert.deepEqual([r.judge(good), r.judge({ ...good, errors: ['lean'] }), r.judge({ ...good, depth: 'close' }), r.judge(good)],
        [{ ok: true, n: 1, why: '' }, { ok: false, n: 1, why: '上身前傾' }, { ok: false, n: 1, why: '不夠低' }, { ok: true, n: 2, why: '' }]);
    assert.deepEqual([r.valid, r.tried, r.result], [2, 4, { seconds: 60, valid: 2 }]);
    r.tick(70001, true);
    assert.equal(r.covers({ start: 69 }), false);
});

test('倒數完從第 1 下數起，校正留著：模擬的人先試蹲 2 下，再考 3 下', () => {
    const frames = film(session('squat', { d: 2.6, n: 5, settle: 3 }), PHONES.桌上).frames, pipeline = new PosePipeline(), tracker = new WorkoutTracker('squat');
    const run = new StrictRun('squat'), seen = [];
    let baseline = null;
    for (const f of frames) {
        const t = tracker.update(pipeline.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), f.t);
        if (t.done && run.phase === 'run') { assert.ok(run.covers(t.done)); seen.push(run.judge(t.done)); }
        if (tracker.items.length === 2 && run.phase === 'wait') { baseline = tracker.baseline; tracker.restart(); run.go(f.t); }
    }
    assert.ok(baseline && tracker.baseline === baseline, '站直的校正沒有重來');
    assert.deepEqual(tracker.items.map(x => x.n), [1, 2, 3]);
    assert.deepEqual(seen.map(x => x.ok && x.n), [1, 2, 3]);
});

test('成績單、紀錄、分享都寫合格幾下；和以前的測驗比，不和平常的比', () => {
    const base = { workout: 'squat', date: Date.UTC(2026, 11, 24, 2), minutes: 1, count: 9, clean: 7, good: 8, close: 1, shallow: 0, best: 60, average: 63, tempo: 3, errors: { lean: 2 }, strict: { seconds: 60, valid: 6 } };
    assert.deepEqual(bigText(base), { value: '6', unit: '下合格' });
    assert.deepEqual(tiles(base, 80).map(t => t.label + t.value), ['測驗1 分鐘', '做了9 下', '不算3 下']);
    assert.equal(describe(base)[0], '深蹲測驗 1 分鐘：合格 6 下');
    assert.match(describe(base)[1], /^深蹲 9 下：/);
    assert.equal(cardPlan({ s: base }).title, '深蹲測驗');
    const usual = { ...base, strict: undefined, count: 20 }, was = v => ({ ...base, strict: { seconds: 60, valid: v } });
    assert.equal(news(base, [usual]).text, '第一次測驗，下次就有得比了');
    assert.equal(news(base, [was(4), usual]).text, '比上次測驗多 2 下');
    assert.equal(strictNews(base, [was(5), was(4)]).text, '比上次測驗多 2 下，是目前最好的一次');
    assert.equal(news(base, [was(8)]).text, '比上次測驗少 2 下');
    assert.equal(news(base, [was(6)]).text, '和上次測驗一樣 6 下');
    assert.equal(news(base, [{ ...was(9), workout: 'pushup' }]).trend, 'first');
    assert.deepEqual([minuteText(60), minuteText(90), STRICT.seconds], ['1 分鐘', '90 秒', 60]);
    // 被改過的紀錄當作平常的運動；不上傳雲端
    for (const bad of [{ seconds: 60, valid: 10 }, { seconds: 60, valid: -1 }, { seconds: 0, valid: 1 }, { seconds: 60, valid: '6' }, 'x', null, []]) assert.equal(savedStrict({ ...base, strict: bad }), null, JSON.stringify(bad));
    assert.equal(savedStrict({ workout: 'plank', count: 2, strict: { seconds: 60, valid: 1 } }), null);
    assert.ok(!JSON.stringify(cloudSession(base)).includes('strict'));
});

test('測驗和平常的一組分開：不拿來比「比上次少 15 下」、不拿來排課表；下次的目標是測驗的', () => {
    const DAY = 86400000, base = { workout: 'squat', minutes: 1, clean: 10, good: 10, close: 0, shallow: 0, best: 60, average: 63, tempo: 3, errors: {} };
    const set = (day, count, more = {}) => ({ ...base, date: Date.UTC(2026, 11, day, 2), count, clean: count, good: count, ...more });
    const exam = (day, count, valid) => set(day, count, { clean: valid, good: valid, close: count - valid, strict: { seconds: 60, valid } });
    const history = [set(20, 10), exam(22, 25, 25)], today = set(24, 11);
    assert.equal(news(today, history).text, '比上次多 1 下', '和 20 號那一組比，不是和 22 號的測驗比');
    assert.equal(previousOf(today, history).date, history[0].date);
    assert.equal(previousOf(exam(24, 20, 18), history).date, history[1].date);
    assert.deepEqual(compare(exam(24, 30, 27), history[1]), ['比上次測驗多 2 下'], '測驗的總結只比合格幾下');
    assert.equal(news(today, [exam(22, 25, 25)]).text, '上次是測驗，下次就有得比了');
    // 課表：照平常的 10 下加，不是照測驗的 25 下；只考過測驗的從起步的下數開始，不說「還沒有紀錄」
    assert.equal(lastBest('squat', history).best.count, 10);
    assert.equal(suggestStep('squat', history).goal, 11);
    assert.deepEqual([suggestStep('squat', [exam(22, 25, 25)]).goal, suggestStep('squat', [exam(22, 25, 25)]).why], [10, '只做過測驗，先從 10 下開始']);
    // 一組接一組做的測驗不寫「第 2 組」
    const soon = { ...exam(24, 20, 18), date: today.date + 3 * 60000 };
    assert.equal(setText(soon, [today]), '');
    // 都做對了：下次測驗多一成；要改的照樣先改
    const clean = exam(24, 20, 20), f = coachFacts(clean, null, lastBest('squat', history));
    assert.deepEqual([topFix(f).kind, topFix(f).title], ['next', '測驗合格 22 下']);
    assert.match(fixedAdvice(f).join(''), /下次測驗合格 22 下/);
    assert.equal(topFix(coachFacts(exam(24, 20, 5), null)).kind, 'fix');
    assert.match(coachPrompt(f), /"這組是":"60 秒測驗，不到位或有錯誤的不算","合格幾下":20/);
    assert.ok(!coachPrompt(f).includes('下次做幾下'));
    // 成長曲線：考過才有「測驗合格幾下」，沒考的天不畫；CSV 多一欄
    assert.equal(metricsOf([today], 'squat').some(m => m.id === 'test'), false);
    assert.equal(metricsOf(history, 'squat').at(-1).id, 'test');
    assert.deepEqual(growthSeries([...history, today, exam(24, 20, 18), { ...exam(24, 20, 15), date: today.date + DAY / 24 }], 'squat', 'test').days.map(d => d.value), [25, 18]);
    assert.deepEqual([historyRow(clean).at(-1), historyRow(today).at(-1), HISTORY_HEAD.at(-1)], [20, '', '測驗合格']);
});
