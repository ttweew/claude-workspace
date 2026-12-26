// 面對手機、蹲得比較淺的人也要數得到（12/27，js/analysis/front-count.js）：用電腦做的 3D 人（tests/person.mjs）照手機的四種擺法拍
//   為什麼：REHAB26 有兩個人蹲到膝蓋 107～113° 就起來，側面拍照樣數（說「再低一點」），面對手機卻四下只數到一下
//   門檻放低以後，彎腰撿東西、走一兩步不能跟著被算進去；看膝蓋、深度計的圈照舊等蹲得夠低才開始
import test from 'node:test';
import assert from 'node:assert/strict';
import { FrontCounter, HIP_RULES } from '../js/analysis/front-count.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { parseRecording } from '../js/data/replay-core.js';
import { repGauge } from '../js/analysis/depth-gauge.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { squat, film, hump, ease, PHONES, FRAME } from './person.mjs';

const FACE = { x: 0, z: 2.6, yaw: 90 }, UP = 174;
const stand = (sec, at = FACE) => [sec, () => ({ pose: squat({ knee: UP }), ...at })];
const down = (knee, more = {}, sec = 1.8) => [sec, u => ({ pose: squat({ knee: UP - (UP - knee) * hump(u), ...(more.lean !== undefined ? { lean: more.lean * hump(u) } : {}) }), ...FACE })];
// 照網站的流程（平滑、擋鬼點、拍攝方向）走一遍；每一格的深度計、面對手機看膝蓋的紅字一起記
function act(script, phone, fps = 30) {
    const parsed = parseRecording(JSON.stringify(film(script, phone, { fps }))), pipe = new PosePipeline(), tracker = new WorkoutTracker('squat'), out = { reps: 0, front: 0, said: new Set(), fill: 0, words: new Set() };
    for (const f of parsed.frames) {
        const p = pipe.process(f.raw, f.t, FRAME.w, FRAME.h), r = tracker.update(p, f.t), g = repGauge(r.count, tracker.counter.config, WORKOUTS.squat.gauge);
        for (const e of r.form.errors) out.said.add(e.id);
        if (g) { out.fill = Math.max(out.fill, g.fill); out.words.add(g.word); }
    }
    out.reps = tracker.items.length;
    out.front = tracker.items.filter(x => x.front).length;
    out.items = tracker.items;
    return out;
}
const five = knee => [stand(1.5), ...Array.from({ length: 5 }, () => [down(knee), stand(0.5)]).flat(), stand(1)];

// 手機放越高，往下看，同樣的蹲法在畫面上往下得越少。數得到的膝蓋角度（12/27 量的，以前 → 現在）：
//   地上 108° → 120°、椅子上 105° → 120°、桌上 95° → 115°、櫃子上 90° → 108°
test('面對手機蹲到膝蓋 110°（手機放櫃子上 105°）：手機四種擺法、每秒 30 或 15 格，5 下都數到 5 下；蹲得深的照舊', () => {
    for (const [where, phone] of Object.entries(PHONES)) for (const fps of [30, 15]) for (const knee of [where === '櫃子上' ? 105 : 110, 95, 60]) {
        const r = act(five(knee), phone, fps);
        assert.deepEqual([r.reps, r.front], [5, 5], `手機在${where}、每秒 ${fps} 格、膝蓋 ${knee}°`);
    }
});

test('只彎一點點（膝蓋 135°）不算', () => {
    for (const phone of Object.values(PHONES)) assert.equal(act(five(135), phone).reps, 0);
});

test('彎腰撿東西：膝蓋只彎一點、上半身倒下去，不是蹲得淺，不算', () => {
    const pick = [stand(1.5), ...Array.from({ length: 4 }, () => [down(118, { lean: 100 }, 2.4), stand(0.8)]).flat()];
    for (const [where, phone] of Object.entries(PHONES)) assert.equal(act(pick, phone).reps, 0, '手機在' + where);
    // 做深蹲時本來就會往前傾：45° 照樣算
    assert.equal(act([stand(1.5), ...Array.from({ length: 3 }, () => [down(105, { lean: 45 }), stand(0.5)]).flat()], PHONES.桌上).reps, 3);
});

test('往前、往旁邊走一步，人在畫面上往下掉一截：腳動了，不算；兩下之間挪一下腳照樣算', () => {
    const at = (dx, dz) => ({ ...FACE, x: FACE.x + dx, z: FACE.z + dz });
    // 往手機走近 0.9 公尺、同時彎一下，再退回去
    const near = [stand(1.5), ...Array.from({ length: 3 }, () => [[1, u => ({ pose: squat({ knee: UP - 45 * ease(u) }), ...at(0, -0.9 * ease(u)) })], [1, u => ({ pose: squat({ knee: UP - 45 * (1 - ease(u)) }), ...at(0, -0.9 * (1 - ease(u))) })], stand(0.6)]).flat()];
    const aside = [stand(1.5), ...Array.from({ length: 3 }, (_, i) => [[1.6, u => ({ pose: squat({ knee: UP - 60 * hump(u) }), ...at((i % 2 ? 1 - u : u) * 0.6, 0) })], stand(0.6, at(i % 2 ? 0 : 0.6, 0))]).flat()];
    for (const [where, phone] of Object.entries(PHONES)) {
        assert.equal(act(near, phone).reps, 0, '往前走，手機在' + where);
        assert.equal(act(aside, phone).reps, 0, '往旁邊走，手機在' + where);
    }
    // 每做完一下，往旁邊挪 25 公分再蹲
    const shuffle = [stand(1.5), ...Array.from({ length: 4 }, (_, i) => [[1.8, u => ({ pose: squat({ knee: UP - 90 * hump(u) }), ...at(i * 0.25, 0) })], [0.5, u => ({ pose: squat({ knee: UP }), ...at((i + u) * 0.25, 0) })]]).flat(), stand(0.5, at(1, 0))];
    assert.equal(act(shuffle, PHONES.桌上).reps, 4);
});

test('蹲得淺的那幾下：不說膝蓋內夾（站著時大家的膝蓋都比腳窄），圈沒有滿、不寫「站直」；蹲得夠低的照舊', () => {
    const shallow = act(five(112), PHONES.桌上), deep = act(five(70), PHONES.桌上);
    assert.deepEqual([...shallow.said], []);
    assert.ok(shallow.items.every(r => r.knees === undefined), '沒有看膝蓋，寫「只數次數」');
    assert.ok(shallow.fill > 0.3 && shallow.fill < 1, '圈填到 ' + shallow.fill);
    assert.ok(!shallow.words.has(WORKOUTS.squat.gauge.up));
    assert.ok(deep.fill === 1 && deep.words.has(WORKOUTS.squat.gauge.up) && deep.items.every(r => Number.isFinite(r.knees)));
});

test('左右腳認反的那幾格不當成腳動了', () => {
    const phone = PHONES.桌上, rec = film(five(110), phone), c = new FrontCounter(HIP_RULES.squat);
    let n = 0;
    rec.frames.forEach((f, i) => {
        const lm = f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
        if (i % 7 < 3) [lm[27], lm[28]] = [lm[28], lm[27]];
        if (c.update(lm, f.t, FRAME.w / FRAME.h).rep) n++;
    });
    assert.equal(n, 5);
});
