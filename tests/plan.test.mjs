// 智慧課表（js/analysis/plan.js，11/14）：照運動紀錄排一套、做完一項換下一項
import test from 'node:test';
import assert from 'node:assert/strict';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { squat, shoot, PHONES, FRAME } from './person.mjs';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };

const { PLAN_START } = await import('../js/analysis/sets.js');
const { PLAN_ORDER, PLAN_RANGE, focusOf, suggestStep, suggestPlan, stepText, planLine, focusText, stepSpeech,
    loadPlanPicks, savePlanPicks, loadPlanRounds, savePlanRounds, roundsText, restSpeech, soonSpeech, PLAN_ROUNDS, ROUND_REST, PlanRun } = await import('../js/analysis/plan.js');
const { validSession } = await import('../js/analysis/session.js');
const { validGoal } = await import('../js/analysis/goal.js');

// 一筆計次的紀錄：做了 count 下、clean 下沒有錯誤、good 下到位；errors 每種錯誤幾下
function reps(workout, count, clean = count, good = count, errors = {}, date = 1) {
    const s = { workout, date, minutes: 1, count, clean, errors, good, close: count - good, shallow: 0, best: 80, average: 85, tempo: 2.5, similarity: 90 };
    assert.equal(validSession(s), true, '測試用的紀錄格式要對');
    return s;
}
// 一筆棒式的紀錄：最久 best 秒；clean：沒有錯誤的次數
function hold(best, clean = 1, errors = {}, date = 1) {
    const s = { workout: 'plank', date, minutes: 1, count: 1, clean, errors, seconds: [best], best, total: best };
    assert.equal(validSession(s), true, '測試用的紀錄格式要對');
    return s;
}

test('沒有紀錄：四個動作照固定的順序，用起步的下數；每一項都是可以用的目標', () => {
    const plan = suggestPlan([], {});
    assert.deepEqual(plan.map(s => s.workout), ['squat', 'pushup', 'plank', 'lunge']);
    assert.deepEqual(plan.map(s => s.goal), [10, 8, 20, 10]);
    assert.equal(plan[0].why, '還沒有紀錄，先從 10 下開始');
    assert.equal(plan[2].why, '還沒有紀錄，先從 20 秒開始');
    for (const s of plan) {
        assert.equal(validGoal(s.workout, s.goal), true);
        assert.equal(s.focus, null);
    }
    assert.equal(planLine(plan), '深蹲 10 下 → 伏地挺身 8 下 → 棒式 20 秒 → 弓箭步 10 下');
    assert.deepEqual(PLAN_START, { squat: 10, pushup: 8, plank: 20, lunge: 10 });
});

test('計次的動作：上次做得不錯多一點、錯誤多先少做、普通做一樣多；只看上次運動那天做得最多的一組', () => {
    // 做得不錯（八成以上到位、沒有錯誤）：多一成（至少 1 下）
    assert.deepEqual(suggestStep('squat', [reps('squat', 10)]), { workout: 'squat', goal: 11, why: '上次 10 下、做得不錯，多 1 下', focus: null });
    assert.equal(suggestStep('squat', [reps('squat', 20, 18, 17)]).goal, 22);
    assert.equal(suggestStep('squat', [reps('squat', 20, 18, 17)]).why, '上次 20 下、做得不錯，多 2 下');
    // 一半以上有錯誤：少兩成
    const poor = suggestStep('squat', [reps('squat', 10, 4, 10, { lean: 6 })]);
    assert.equal(poor.goal, 8);
    assert.equal(poor.why, '上次 10 下有 6 下要注意，先少做幾下、把動作做好');
    // 普通（沒到八成、也沒有一半以上錯）：一樣多
    const same = suggestStep('lunge', [reps('lunge', 10, 7, 9, { knee: 3 })]);
    assert.equal(same.goal, 10);
    assert.equal(same.why, '上次 10 下，這次做一樣多、做得更好');
    // 蹲得淺（到位不到八成）也不算做得不錯
    assert.equal(suggestStep('squat', [reps('squat', 10, 10, 5)]).goal, 10);
    // 只看上次運動那天（紀錄是舊的在前面）；別的動作的紀錄不算
    const day = 86400000, history = [reps('squat', 30, 30, 30, {}, day), reps('pushup', 5, 5, 5, {}, 2 * day), reps('squat', 6, 6, 6, {}, 3 * day)];
    assert.equal(suggestStep('squat', history).goal, 7);
    assert.equal(suggestStep('pushup', history).goal, 6);
    assert.equal(suggestStep('lunge', history).goal, 10);
    // 那天連著做了三組，後面累了越做越少：照最多的那一組排，不會越排越少
    const sets = [10, 9, 7].map((n, i) => reps('squat', n, n, n, {}, 3 * day + i * 180000));
    assert.deepEqual([suggestStep('squat', sets).goal, suggestStep('squat', sets).why], [11, '上次最多的一組 10 下、做得不錯，多 1 下']);
});

test('你說還能再做幾下（12/24）：很輕鬆多兩成、快做到底了一樣多；動作不好先顧動作', () => {
    const say = (s, effort) => { const step = suggestStep(s.workout, [{ ...s, effort }]); return [step.goal, step.why]; };
    assert.deepEqual(say(reps('squat', 10), 'easy'), [12, '上次 10 下、你說還有力氣，多 2 下']);
    assert.deepEqual(say(reps('squat', 10), 'right'), [11, '上次 10 下、做得不錯，多 1 下']);
    assert.deepEqual(say(reps('squat', 10), 'hard'), [10, '上次 10 下、你說快做到底了，這次一樣多就好']);
    assert.deepEqual(say(reps('squat', 10, 4, 10, { lean: 6 }), 'easy'), [8, '上次 10 下有 6 下要注意，先少做幾下、把動作做好']);
    assert.deepEqual(say(hold(23), 'easy'), [30, '上次最久 23 秒、你說很輕鬆，這次 30 秒']);
    assert.deepEqual(say(hold(23), 'hard'), [20, '上次最久 23 秒、你說很累，這次 20 秒就好']);
    // 被改過的答案當作沒回答
    for (const bad of ['constructor', 'EASY', 2, null, {}]) assert.equal(say(reps('squat', 10), bad)[0], 11, String(bad));
});

test('計次的範圍 3～30 下：做太少、做很多時，下數和理由對得上', () => {
    assert.deepEqual(PLAN_RANGE, { reps: [3, 30], hold: [10, 120] });
    assert.equal(suggestStep('squat', [reps('squat', 2)]).why, '上次 2 下、做得不錯，多 1 下');
    const few = suggestStep('squat', [reps('squat', 2, 0, 2, { lean: 2 })]);
    assert.equal(few.goal, 3);
    assert.equal(few.why, '上次 2 下，這次試試 3 下');
    const three = suggestStep('squat', [reps('squat', 3, 1, 3, { lean: 2 })]);
    assert.equal(three.goal, 3);
    assert.equal(three.why, '上次 3 下有 2 下要注意，這次做一樣多、把動作做好');
    const cap = suggestStep('squat', [reps('squat', 30)]);
    assert.equal(cap.goal, 30);
    assert.equal(cap.why, '上次 30 下、做得不錯；課表每一項最多 30 下');
    const many = suggestStep('squat', [reps('squat', 50)]);
    assert.equal(many.goal, 30);
    assert.equal(many.why, '上次 50 下；課表每一項最多 30 下');
    assert.equal(suggestStep('squat', [reps('squat', 50, 10, 50, { lean: 40 })]).goal, 30);
    // 每一種情況排出來的都在範圍內、是整數
    for (let n = 1; n <= 60; n++) {
        for (const clean of [0, Math.floor(n / 2), n]) {
            const s = suggestStep('pushup', [reps('pushup', n, clean, n, clean < n ? { sag: n - clean } : {})]);
            assert.ok(Number.isInteger(s.goal) && s.goal >= 3 && s.goal <= 30, n + ' 下 → ' + s.goal);
            assert.ok(typeof s.why === 'string' && s.why.startsWith('上次 ' + n + ' 下'), s.why);
        }
    }
});

test('棒式：看最久的一次，以 5 秒為一格；撐得穩多 5 秒、姿勢有跑掉先撐穩；範圍 10～120 秒', () => {
    assert.deepEqual(suggestStep('plank', [hold(23)]), { workout: 'plank', goal: 25, why: '上次最久 23 秒、撐得穩，這次 25 秒', focus: null });
    assert.equal(suggestStep('plank', [hold(20)]).goal, 25);
    assert.equal(suggestStep('plank', [hold(23.9)]).why, '上次最久 23 秒、撐得穩，這次 25 秒', '秒數無條件捨去，和畫面一樣');
    const loose = suggestStep('plank', [hold(23, 0, { sag: 1 })]);
    assert.equal(loose.goal, 20);
    assert.equal(loose.why, '上次最久 23 秒、姿勢有跑掉，這次 20 秒、撐穩一點');
    assert.equal(suggestStep('plank', [hold(20, 0, { pike: 1 })]).why, '上次最久 20 秒、姿勢有跑掉，這次 20 秒、撐穩一點');
    // 太短：最少 10 秒（最後 5 秒要倒數）
    assert.equal(suggestStep('plank', [hold(6)]).why, '上次最久 6 秒，這次試試 10 秒');
    assert.equal(suggestStep('plank', [hold(6, 0, { sag: 1 })]).goal, 10);
    // 很久：最多 120 秒
    assert.equal(suggestStep('plank', [hold(118)]).why, '上次最久 118 秒、撐得穩，這次 120 秒');
    assert.equal(suggestStep('plank', [hold(120)]).why, '上次最久 120 秒、撐得穩；課表每一項最多 120 秒');
    assert.equal(suggestStep('plank', [hold(300, 0, { sag: 1 })]).why, '上次最久 300 秒；課表每一項最多 120 秒');
    for (let sec = 1; sec <= 400; sec += 3) {
        for (const clean of [0, 1]) {
            const s = suggestStep('plank', [hold(sec, clean, clean ? {} : { sag: 1 })]);
            assert.ok(s.goal >= 10 && s.goal <= 120 && s.goal % 5 === 0, sec + ' 秒 → ' + s.goal);
        }
    }
});

test('「目標」卡片設了目標的動作照使用者設的；設得不對的（被改過）不理', () => {
    const history = [reps('squat', 10)];
    assert.deepEqual(suggestStep('squat', history, { squat: 15 }), { workout: 'squat', goal: 15, why: '照你設的目標', focus: null });
    assert.equal(suggestStep('plank', [], { plank: 45 }).goal, 45);
    assert.equal(suggestStep('squat', history, { squat: 9999 }).goal, 11);
    assert.equal(suggestStep('squat', history, { squat: '15' }).goal, 11);
    assert.equal(suggestStep('squat', history, null).goal, 11);
    // 別的動作的目標不影響
    assert.equal(suggestStep('squat', history, { pushup: 20 }).goal, 11);
});

test('弱點提醒：最近 3 次同一種錯誤加起來 2 下以上，挑最多的那一種；不認得的錯誤代號不算', () => {
    const history = [
        reps('squat', 10, 9, 10, { lean: 1 }, 1),          // 第 4 舊：不看
        reps('squat', 10, 8, 10, { heel: 2 }, 2),
        reps('squat', 10, 7, 10, { lean: 3 }, 3),
        reps('squat', 10, 9, 10, { lean: 1, heel: 1 }, 4)
    ];
    assert.deepEqual(focusOf('squat', history), { id: 'lean', count: 4, sessions: 3 });
    const step = suggestStep('squat', history);
    assert.equal(focusText(step), '最近 3 次有 4 下上身前傾');
    assert.equal(stepSpeech(step, true), '課表開始：深蹲 11 下，記得胸口挺起來');
    assert.equal(stepSpeech(step, false), '下一個：深蹲 11 下，站好就開始，記得胸口挺起來');
    // 只出現 1 下：不提醒（可能是偵測跳一下）
    assert.equal(focusOf('squat', [reps('squat', 10, 9, 10, { lean: 1 })]), null);
    assert.equal(focusText(suggestStep('squat', [reps('squat', 10, 8, 10, { lean: 2 })])), '上次有 2 下上身前傾');
    // 棒式的單位是「次」
    assert.equal(focusText(suggestStep('plank', [hold(20, 0, { sag: 1 }, 1), hold(20, 0, { sag: 1 }, 2)])), '最近 2 次有 2 次塌腰');
    // 紀錄被改過：不是這個動作的規則、JavaScript 內建的名字、不是整數的次數都不算
    const bad = [reps('squat', 10, 5, 10, { knee: 5, constructor: 9, __proto__: 9, toString: 9 })];
    assert.equal(focusOf('squat', bad), null);
    const odd = { ...reps('squat', 10, 5, 10, {}), errors: { lean: 2.5, heel: -3 } };
    assert.equal(focusOf('squat', [odd]), null);
    // 沒有弱點：只講這一項要做什麼
    assert.equal(stepSpeech(suggestStep('pushup', []), false), '下一個：伏地挺身 8 下，趴好就開始');
    assert.equal(stepSpeech(suggestStep('plank', []), false), '下一個：棒式 20 秒，撐好就開始計時');
    assert.equal(stepSpeech(suggestStep('lunge', []), false), '下一個：弓箭步 10 下，站好就開始');
    assert.equal(stepSpeech(suggestStep('plank', []), true), '課表開始：棒式 20 秒');
});

test('不是課表裡的動作、壞掉的紀錄：不出錯', () => {
    for (const id of ['free', 'constructor', '__proto__', '', null, undefined, 42]) assert.equal(suggestStep(id, [], {}), null, String(id));
    assert.equal(suggestStep('squat', null).goal, 10);
    assert.equal(suggestStep('squat', 'abc').goal, 10);
    assert.equal(suggestStep('squat', [null, undefined, 3, 'x']).goal, 10);
    assert.equal(focusOf('squat', [{ workout: 'squat' }]), null);
});

test('勾選要做哪幾項：照固定的順序、會記住；存的值被改過就當四項都做', () => {
    store.clear();
    assert.deepEqual(loadPlanPicks(), PLAN_ORDER);
    assert.deepEqual(savePlanPicks(['lunge', 'squat']), ['squat', 'lunge']);
    assert.deepEqual(loadPlanPicks(), ['squat', 'lunge']);
    assert.deepEqual(suggestPlan([], {}, loadPlanPicks()).map(s => s.workout), ['squat', 'lunge']);
    for (const raw of ['{"squat":true}', '"squat"', '[]', '["free","constructor"]', '[1,2]', 'not json', 'null']) {
        store.set('planPicks', raw);
        assert.deepEqual(loadPlanPicks(), PLAN_ORDER, raw);
    }
    store.set('planPicks', '["plank","hack","plank"]');
    assert.deepEqual(loadPlanPicks(), ['plank']);
    // picks 不是陣列：四項都排；裡面不認得的不理
    assert.equal(suggestPlan([], {}, 'squat').length, 4);
    assert.deepEqual(suggestPlan([], {}, ['pushup', 'nope']).map(s => s.workout), ['pushup']);
    assert.deepEqual(savePlanPicks(null), []);
});

test('課表進行：做到了換下一項、人到位了就開始數、最後一項做完就結束；卡片的字', () => {
    const steps = suggestPlan([], {}, ['squat', 'pushup', 'plank']);
    const run = new PlanRun(steps);
    assert.equal(run.finished, false);
    assert.equal(stepText(run.step), '深蹲 10 下');
    assert.equal(stepText(run.next), '伏地挺身 8 下');
    assert.equal(run.counting(null, 0), true, '第一項和平常一樣，一直給計次看');
    assert.equal(run.counts({ bottom: 1 }), true);
    assert.equal(run.cardText(), '第 1／3 項：深蹲 10 下；做到了自動換伏地挺身');
    // 還沒做到、別的動作的次數都不算做到
    assert.equal(run.reached('squat', 9), false);
    assert.equal(run.reached('pushup', 10), false);
    assert.equal(run.reached('squat', NaN), false);
    assert.equal(run.reached('squat', 10), true);
    // 錄製中不能換：先記著（這時不會再說一次做到了）
    run.waiting = true;
    assert.equal(run.reached('squat', 11), false);
    assert.equal(run.cardText(true), '第 1／3 項：深蹲 10 下做到了；錄製中不能換下一項（先停止錄製）');
    // 換下一項：趴著做的馬上給計次看（plan-start.js）；還沒趴好，卡片寫「趴好就開始」
    assert.equal(stepText(run.advance(1000)), '伏地挺身 8 下');
    assert.equal(run.waiting, false);
    assert.equal(run.counting(null, 1000), true);
    assert.equal(run.cardText(), '第 2／3 項：伏地挺身 8 下，趴好就開始');
    run.arrive(false);
    assert.equal(run.arrived, false);
    run.arrive(true);
    assert.equal(run.cardText(), '第 2／3 項：伏地挺身 8 下；做到了自動換棒式');
    // 棒式是秒數
    run.advance(20000);
    assert.equal(run.reached('plank', 19.9), false);
    assert.equal(run.reached('plank', 20), true);
    assert.equal(run.next, null);
    assert.equal(run.cardText(), '第 3／3 項：棒式 20 秒，撐好就開始計時');
    run.arrive(true);
    assert.equal(run.cardText(), '第 3／3 項：棒式 20 秒；最後一項');
    // 最後一項做完：結束
    assert.equal(run.advance(50000), null);
    assert.equal(run.finished, true);
    assert.equal(run.step, null);
    assert.equal(run.next, null);
    assert.equal(run.reached('plank', 99), false);
    assert.equal(run.counting(null, 50000), true);
    assert.equal(run.cardText(), '課表完成：深蹲 10 下 → 伏地挺身 8 下 → 棒式 20 秒；按「結束」看總結');
    assert.equal(run.advance(70000), null, '結束之後再叫也不出錯');
});

test('課表進行：站著做的（弓箭步）沒看到人站直以前不數，卡片寫「站好就開始」', () => {
    const run = new PlanRun(suggestPlan([], {}, ['plank', 'lunge']));
    run.advance(1000);
    assert.equal(run.counting(null, 1033), false);
    // 姿勢對、但還沒站直：還不算到位（站直的判斷在 tests/plan-start.test.mjs）
    run.arrive(true);
    assert.equal(run.cardText(), '第 2／2 項：弓箭步 10 下，站好就開始');
});

test('課表進行：卡片寫弱點；空的課表一開始就是結束', () => {
    const history = [reps('squat', 10, 8, 10, { lean: 2 })];
    const run = new PlanRun(suggestPlan(history, {}, ['squat']));
    assert.equal(run.cardText(), '第 1／1 項：深蹲 11 下；上次有 2 下上身前傾；最後一項');
    for (const empty of [[], null, undefined, [null]]) {
        const none = new PlanRun(empty);
        assert.equal(none.finished, true);
        assert.equal(none.step, null);
    }
});

test('正面也數（12/14）：比例只算側面數的；全部是正面數的看不出做得好不好，做一樣多、提醒側身', () => {
    // 10 下：6 下正面數的、側面 4 下都到位沒錯誤 → 做得不錯，多 1 下（以前會用 4／10 算成普通）
    const mixed = { ...reps('squat', 10, 4, 4), close: 0, front: 6 };
    assert.equal(validSession(mixed), true);
    const step = suggestStep('squat', [mixed]);
    assert.deepEqual([step.goal, step.why], [11, '上次 10 下、做得不錯，多 1 下']);
    // 全部是正面數的：沒有角度、沒判斷
    const all = { workout: 'lunge', date: 1, minutes: 1, count: 8, clean: 0, errors: {}, good: 0, close: 0, shallow: 0, front: 8, tempo: 2 };
    assert.equal(validSession(all), true);
    const same = suggestStep('lunge', [all]);
    assert.deepEqual([same.goal, same.why], [8, '上次 8 下都只數次數、看不到姿勢；這次側身做，網站才能判斷']);
});

test('做好幾輪（12/24）：同一套排開，第二輪以後先休息；卡片寫第幾輪第幾項；最後一輪做完才結束', () => {
    const steps = suggestPlan([], {}, ['squat', 'pushup']);
    const plan = new PlanRun(steps, 2);
    assert.deepEqual(plan.steps.map(s => [s.workout, s.round, s.rest]), [['squat', 1, 0], ['pushup', 1, 0], ['squat', 2, ROUND_REST], ['pushup', 2, 0]]);
    assert.equal(plan.line, '深蹲 10 下 → 伏地挺身 8 下，做 2 輪');
    assert.match(plan.cardText(), /^第 1 輪第 1／2 項：深蹲 10 下/);
    plan.advance(1000);
    assert.equal(plan.restLeft(1000), 0, '同一輪裡換動作不用休息');
    const next = plan.advance(20000);
    assert.deepEqual([next.workout, plan.restLeft(20000), plan.restLeft(20001), plan.restLeft(79001), plan.restLeft(80000)], ['squat', 60, 60, 1, 0]);
    assert.equal(plan.cardText(), '休息 1 分鐘，接著第 2 輪：深蹲 10 下');
    assert.equal(restSpeech(next), '第 1 輪完成，休息 1 分鐘');
    assert.equal(soonSpeech(next), '再 10 秒：深蹲 10 下，站好準備');
    plan.skipRest();
    plan.arrive(true);
    plan.advance(90000);
    assert.equal(plan.advance(99000), null);
    assert.equal(plan.finished, true);
    assert.equal(plan.cardText(), '課表完成：深蹲 10 下 → 伏地挺身 8 下，做 2 輪；按「結束」看總結');
    // 一輪：和以前一樣，沒有輪數、沒有休息
    const one = new PlanRun(steps);
    assert.deepEqual([one.steps.length, one.line, one.steps.every(s => !s.rest)], [2, '深蹲 10 下 → 伏地挺身 8 下', true]);
    assert.match(one.cardText(), /^第 1／2 項：/);
});

// 站在 3 公尺外、側面對著手機的人（模擬的，tests/person.mjs）
function standing() {
    const seen = shoot(squat(), { x: 0, z: 3, yaw: 0 }, PHONES['椅子上']).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
    const pipe = new PosePipeline();
    for (let i = 0; i < 9; i++) pipe.process(seen, i * 33, FRAME.w, FRAME.h);      // 先看幾格：拍攝方向要連續幾格才定
    return pipe.process(seen, 300, FRAME.w, FRAME.h);
}
test('休息的 60 秒：不數；剩 10 秒講一次、時間到講一次；最後 5 秒提早開始做的也算；可以跳過', () => {
    const body = standing(), steps = suggestPlan([], {}, ['squat']);
    const fresh = () => { const p = new PlanRun(steps, 3); p.advance(0); return p; };
    const plan = fresh(), calls = [], counted = [];
    for (let t = 0; t <= 62000; t += 100) {
        const call = plan.restCall(t);
        if (call) calls.push([t, call]);
        if (plan.counting(body, t)) counted.push(t);
    }
    assert.deepEqual(calls, [[50000, 'soon'], [60000, 'go']]);
    assert.ok(counted[0] >= 55000 && counted[0] <= 55500, '最後 5 秒開始看（站直 0.3 秒後開始數）：' + counted[0]);
    // 手機卡住、一格跳過 10 秒：兩句都還是只講一次，過時的那句不補講
    const slow = fresh();
    assert.deepEqual([slow.restCall(40000), slow.restCall(61000), slow.restCall(62000)], [null, 'go', null]);
    // 跳過：馬上開始看；沒在休息時按了沒事
    const skip = fresh();
    assert.deepEqual([skip.resting(1000), skip.skipRest(), skip.resting(1000), skip.restLeft(1000), skip.skipRest(), skip.restCall(1000)], [true, true, false, 0, false, null]);
});

// 12/27：以前只有休息、暖身可以跳過，新手卡在伏地挺身就只能結束整套
test('「跳過…」那顆按鈕：正在做是跳過這一項，休息是跳過休息；暖身（有自己的按鈕）、做完了沒有', () => {
    const steps = suggestPlan([], {}, ['squat', 'pushup']), plan = new PlanRun(steps, 2);
    const seen = [plan.skipText()];
    for (let i = 0; i < 4; i++) { plan.advance(1000 * i); seen.push(plan.skipText()); }
    assert.deepEqual(seen, ['跳過這一項', '跳過這一項', '跳過休息', '跳過這一項', '']);
    const warm = new PlanRun(steps, 1, { done: false });
    assert.equal(warm.skipText(), '');
    warm.warm.done = true;
    assert.equal(warm.skipText(), '跳過這一項');
    // 錄製中按了：先記著，卡片不能寫「做到了」
    const locked = new PlanRun(steps);
    locked.waiting = 'skip';
    assert.equal(locked.cardText(true), '第 1／2 項：深蹲 10 下，要跳過；錄製中不能換下一項（先停止錄製）');
    locked.waiting = true;
    assert.equal(locked.cardText(true), '第 1／2 項：深蹲 10 下做到了；錄製中不能換下一項（先停止錄製）');
});

test('做幾輪會記住；被改過的當作 1 輪', () => {
    for (const n of PLAN_ROUNDS) assert.deepEqual([savePlanRounds(n), loadPlanRounds()], [n, n]);
    for (const bad of [0, 4, 1.5, '2', null, {}]) assert.equal(savePlanRounds(bad), 1, String(bad));
    for (const bad of ['{', '"2"', '9', '[]']) { store.set('planRounds', bad); assert.equal(loadPlanRounds(), 1, bad); }
    assert.deepEqual([roundsText(1), roundsText(2)], ['', '，做 2 輪']);
    for (const bad of [undefined, 0, 99, 'x']) assert.equal(new PlanRun(suggestPlan([], {}), bad).rounds, 1);
});
