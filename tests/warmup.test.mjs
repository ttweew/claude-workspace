// 課表先暖身（js/analysis/warmup.js、plan.js）（12/24）
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const { WARMUP, WARM_SECONDS, WARM_TEXT, WarmUp, loadWarm, saveWarm, stillWarm } = await import('../js/analysis/warmup.js');
const { PlanRun, suggestPlan, stepSpeech } = await import('../js/analysis/plan.js');

// 每 100 毫秒問一次，記下講了什麼、在第幾秒
function run(warm, to, from = 0) {
    const said = [];
    for (let t = from; t <= to; t += 100) {
        const call = warm.tick(t);
        if (call) said.push([Math.round((t - from) / 1000), call.kind, call.say]);
    }
    return said;
}

test('暖身：五個動作一共 2 分鐘，時間到換下一個，一半的時候換腳、反過來；講的話都短', () => {
    assert.equal(WARM_SECONDS, 120);
    assert.equal(WARM_TEXT, '暖身 2 分鐘');
    const warm = new WarmUp(), said = run(warm, 125000, 5000 * 0);
    assert.deepEqual(said.map(x => x.slice(0, 2)), [[0, 'move'], [30, 'move'], [40, 'half'], [50, 'move'], [70, 'move'], [80, 'half'], [90, 'move'], [120, 'done']]);
    assert.equal(said[0][2], '暖身 2 分鐘，先原地踏步，膝蓋抬高');
    assert.deepEqual(said.filter(x => x[1] === 'half').map(x => x[2]), ['反過來，往後繞', '換腳']);
    assert.ok(WARMUP.every(m => m.say.length <= 14 && m.how.length <= 24));
    assert.equal(warm.done, true);
    assert.equal(warm.move, null);
    assert.deepEqual(run(warm, 130000, 126000), []);
});

test('剩幾秒：無條件進位；切到別的 App 很久再回來，換下一個從頭數，不會一次跳過好幾個', () => {
    const warm = new WarmUp();
    assert.equal(warm.left(0), 30, '還沒開始：先寫滿的');
    warm.tick(1000);
    assert.equal(warm.left(1000), 30);
    assert.equal(warm.left(1001), 30);
    assert.equal(warm.left(30500), 1);
    assert.equal(warm.tick(600000).kind, 'move');
    assert.deepEqual([warm.index, warm.left(600000)], [1, 20]);
    assert.equal(warm.skip(), true);
    assert.deepEqual([warm.skip(), warm.tick(600100), warm.left(600100)], [false, null, 0]);
});

test('課表：暖身的時候不數、不看站位，卡片寫第幾個；暖身完照常開始第一項', () => {
    const steps = suggestPlan([], {}, ['squat', 'pushup']), plan = new PlanRun(steps, 1, new WarmUp());
    plan.warm.tick(0);
    assert.deepEqual([plan.warming, plan.resting(0), plan.counting(null, 0)], [true, true, false]);
    assert.equal(plan.cardText(), '暖身 1／5：原地踏步');
    plan.warm.skip();
    assert.deepEqual([plan.warming, plan.resting(0), plan.counting(null, 0)], [false, false, true]);
    assert.equal(plan.cardText(), '第 1／2 項：深蹲 10 下；做到了自動換伏地挺身');
    // 不暖身的和以前一樣
    assert.deepEqual([new PlanRun(steps).warming, new PlanRun(steps).resting(0)], [false, false]);
});

test('要不要暖身：預設要、會記住；15 分鐘內才剛運動完，身體還是熱的，不用', () => {
    assert.equal(loadWarm(), true);
    saveWarm(false);
    assert.equal(loadWarm(), false);
    saveWarm(true);
    assert.equal(loadWarm(), true);
    const now = 1e12, done = ago => [{ workout: 'plank', date: now - ago * 60000, minutes: 1 }];
    assert.deepEqual([stillWarm(done(5), now), stillWarm(done(16), now), stillWarm(done(17), now), stillWarm([], now), stillWarm(null, now)], [true, true, false, false, false]);
});

test('上次太難的動作：課表先說可以怎麼做，講這個就不講弱點（一次只講一件事）', () => {
    const last = { workout: 'pushup', date: 1, minutes: 1, count: 4, clean: 4, errors: {}, good: 4, close: 0, shallow: 0, best: 80, average: 85, tempo: 2.5, similarity: 90, effort: 'hard' };
    const [step] = suggestPlan([last], {}, ['pushup']);
    assert.equal(step.easy, '太累就跪著做');
    assert.equal(stepSpeech(step, false), '下一個：伏地挺身 4 下，趴好就開始，太累就跪著做');
    assert.equal(suggestPlan([{ ...last, effort: 'right' }], {}, ['pushup'])[0].easy, undefined);
});
