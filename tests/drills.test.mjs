// 怎麼練（js/analysis/drills.js）、後來就改過來了（learned.js）、上次要改的改好了沒（follow-up.js）、練習和暖身的圖（js/ui/figures.js）（12/24）
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.window = globalThis.window || {};
const { DRILLS, pickDrill, tooHard, easyWords } = await import('../js/analysis/drills.js');
const { learnedIn, savedLearned } = await import('../js/analysis/learned.js');
const { followUp } = await import('../js/analysis/follow-up.js');
const { coachFacts, topFix } = await import('../js/analysis/coach.js');
const { summarize, validSession } = await import('../js/analysis/session.js');
const { sideRules, FORM_RULES } = await import('../js/analysis/form.js');
const { news } = await import('../js/analysis/score-card.js');
const { FIGURES } = await import('../js/ui/figures.js');
const { WARMUP } = await import('../js/analysis/warmup.js');
const { coachPrompt } = await import('../js/cloud/ai-coach.js');

// 一組：每一下 [到位了沒, 錯誤]
const rep = (n, depth, errors = []) => ({ n, min: depth === 'good' ? 60 : 85, level: depth === 'good' ? 0 : 20, depth, start: n * 3, bottom: n * 3 + 1, end: n * 3 + 2, errors, similarity: 90 });
const set = (list, id = 'squat', date = 1e12) => summarize(id, list.map(([depth, errors], i) => rep(i + 1, depth, errors)), date, date + 60000);
const times = (n, x) => Array.from({ length: n }, () => x);
const picked = (s, effort) => { const f = coachFacts(effort ? { ...s, effort } : s, null); return pickDrill(f, topFix(f)); };
const GOOD = ['good', []], LEAN = ['good', ['lean']];

test('每一個練習都寫得完整、有會動的圖；字夠短，手機上放得下', () => {
    for (const [id, d] of Object.entries(DRILLS)) {
        assert.ok(d.name && d.why && d.dose && d.levels.easier && d.levels.harder, id);
        assert.ok(d.name.length <= 8, d.name);
        assert.ok(d.steps.length >= 2 && d.steps.length <= 3 && d.steps.every(x => x.length <= 24), d.steps.join());
        assert.ok(FIGURES[id], id + ' 沒有圖');
    }
    for (const m of WARMUP) assert.ok(FIGURES[m.id], m.id + ' 沒有圖');
    assert.equal(Object.keys(FIGURES).length, Object.keys(DRILLS).length + WARMUP.length, '沒有用不到的圖');
});

test('圖裡的人都在圖框裡、腳不會陷進地面；手腳不會突然變長', () => {
    const long = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (const [id, f] of Object.entries(FIGURES)) {
        for (let d = 0; d <= 1.0001; d += 0.05) {
            const p = f.pose(Math.min(1, d));
            for (const q of [...p.lines.flat(), p.head]) assert.ok(q.every(Number.isFinite) && q[0] >= 2 && q[0] <= 238 && q[1] >= 6 && q[1] <= 162, id + ' ' + d.toFixed(2) + ' ' + q);
            // 站寬一點蹲是從正面看，大腿會朝著你，看起來比較短；其他的圖每一段都不超過大腿的長度
            if (id !== 'wide') for (const l of p.lines) for (let i = 1; i < l.length; i++) assert.ok(long(l[i - 1], l[i]) <= 48, id + ' ' + d.toFixed(2) + ' 有一段長 ' + long(l[i - 1], l[i]).toFixed(1));
        }
    }
});

test('一直錯：給對應那一種錯的練習；每一種錯、沒到位、下去太快都有得練', () => {
    const bad = ids => set([...times(3, GOOD), ...times(4, ['good', ids]), GOOD]);
    assert.equal(picked(bad(['lean'])).name, '扶門框深蹲');
    assert.equal(picked(bad(['heel'])).need, '一面牆');
    assert.equal(picked(set([...times(2, GOOD), ...times(8, ['close', []])])).name, '椅子深蹲');
    for (const id of ['squat', 'pushup', 'plank', 'lunge']) {
        for (const rule of FORM_RULES[id]) assert.ok(pickDrill({ workout: id, kind: 'reps' }, { kind: 'fix', id: rule.id }), id + ' ' + rule.id);
        if (id !== 'plank') for (const more of ['depth', 'fast']) assert.ok(pickDrill({ workout: id, kind: 'reps' }, { kind: 'fix', id: more }), id + ' ' + more);
    }
    assert.ok(sideRules('squat').length);
    // 沒有要練的：做得好、累了要多休息、側身這種；被改過的動作、代號
    assert.equal(picked(set(times(8, GOOD))), null);
    for (const id of ['tired', 'turn', 'rhythm', 'stall', 'constructor', undefined]) assert.equal(pickDrill({ workout: 'squat', kind: 'reps' }, { kind: 'fix', id }), null, String(id));
    assert.equal(pickDrill({ workout: 'constructor', kind: 'reps' }, { kind: 'fix', id: 'lean' }), null);
    assert.equal(pickDrill(null, null), null);
});

test('提醒之後就改過來的：不給練習，說下次從第一下就注意', () => {
    const s = set([...times(3, LEAN), ...times(5, GOOD)]);
    assert.deepEqual(s.learned, ['lean']);
    assert.equal(validSession(JSON.parse(JSON.stringify(s))), true);
    const fix = topFix(coachFacts(s, null));
    assert.deepEqual([fix.title, fix.learned], ['一開始就胸口挺起來', true]);
    assert.equal(picked(s), null);
    // 前面不夠低、後來就夠低了
    const low = set([...times(5, ['close', []]), ...times(4, GOOD)]);
    assert.deepEqual(low.learned, ['depth']);
    assert.equal(topFix(coachFacts(low, null)).title, '第一下就做到位');
    // 給 Gemini 的和成績單同一件事：一直錯的給同一個練習，改過來的說改過來了
    assert.ok(coachPrompt(coachFacts(s, null)).includes('"這些錯誤後來就改過來了":["上身前傾"]') && !coachPrompt(coachFacts(s, null)).includes('可以練的'));
    assert.ok(coachPrompt(coachFacts(set(times(6, LEAN)), null)).includes('"可以練的":"扶門框深蹲，10 下，做 2 組"'));
});

test('什麼叫「後來就改過來了」：前面一半以上都錯、最後連續 3 下以上都對', () => {
    const at = s => learnedIn('squat', [...s].map((c, i) => rep(i + 1, 'good', c === 'x' ? ['lean'] : [])));
    assert.deepEqual(at('xxx...'), ['lean']);
    assert.deepEqual(at('x.x....'), ['lean']);
    assert.deepEqual(at('xxxx..'), [], '只有兩下可能剛好沒偵測到');
    assert.deepEqual(at('.x..x.....'), [], '偶爾錯一下，不是學會了');
    assert.deepEqual(at('x.........'), [], '只錯第一下，可能還沒站好');
    assert.deepEqual(at('......'), []);
    // 後面三下轉成面對手機：看不到上身，不能說改過來了
    const turned = [...'xxx'].map((c, i) => rep(i + 1, 'good', ['lean'])).concat([4, 5, 6].map(n => ({ n, front: true, start: n, end: n + 1, bottom: n, errors: [] })));
    assert.deepEqual(learnedIn('squat', turned), []);
    // 被改過的紀錄
    assert.deepEqual(savedLearned({ workout: 'squat', learned: ['lean', 'depth', 'constructor', 5, 'sag'] }), ['lean', 'depth']);
    for (const bad of [null, {}, { workout: 'squat', learned: 'lean' }]) assert.deepEqual(savedLearned(bad), []);
});

test('太難了：做不到起步的一半、又說快沒力了，先給簡單的版本；課表也先說可以怎麼做', () => {
    const four = set(times(4, GOOD), 'pushup');
    assert.equal(picked(four), null, '只做 4 下可能只是試一下');
    const hard = picked(four, 'hard');
    assert.deepEqual([hard.name, hard.easier, hard.lead], ['跪姿伏地挺身', true, '做 4 下就快沒力了，先做簡單的版本。']);
    assert.equal(picked(set(times(9, GOOD), 'pushup'), 'hard'), null);
    const plank = summarize('plank', [{ seconds: 8.6, errors: [] }], 1e12, 1e12 + 9000);
    assert.deepEqual([picked(plank, 'hard').name, picked(plank, 'hard').lead], ['跪姿棒式', '撐 8 秒就快沒力了，先做簡單的版本。']);
    assert.equal(easyWords('pushup', 4, 'hard'), '太累就跪著做');
    assert.equal(easyWords('pushup', 4, 'right'), '');
    for (const id of ['free', 'constructor']) assert.equal(tooHard(id, 1, 'hard'), false);
});

test('上次要改的這次改好了：接在「和上次比」後面；差一點點、看不到、下數太少都不說', () => {
    const bad = set([...times(2, GOOD), ...times(6, LEAN), ...times(2, GOOD)]), later = (list, id) => set(list, id, 1e12 + 86400000);
    assert.equal(followUp(later(times(10, GOOD)), [bad]), '上身前傾沒有了');
    assert.equal(news(later(times(8, GOOD)), [bad]).text, '比上次少 2 下，但是上身前傾沒有了');
    assert.equal(followUp(later([...times(9, GOOD), LEAN]), [bad]), '上身前傾只剩 1 下');
    assert.equal(followUp(later([...times(7, GOOD), ...times(3, LEAN)]), [bad]), '', '6 下變 3 下：還是常常錯');
    assert.equal(followUp(later(times(4, GOOD)), [bad]), '', '只做 4 下看不出來');
    assert.equal(followUp(later(times(10, GOOD)), [set(times(10, GOOD))]), '', '上次沒有要改的');
    assert.equal(followUp(later(times(10, GOOD)), [set([...times(4, GOOD), ...times(6, ['close', []])])]), '到位從 4 下變 10 下');
    assert.equal(followUp(later(times(10, GOOD), 'lunge'), [bad]), '', '不同的動作');
    assert.equal(followUp(later(times(10, GOOD)), []), '');
});
