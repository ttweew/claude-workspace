// 照真的用法走一遍（12/23）：模擬的人（person.mjs）在手機旁邊按開始 → 走到定位 → 做 → 走回來按結束，經過網站完整的處理
//   手機放地上、椅子上、桌上、櫃子上；站近、站遠；正側面、斜一點。找到過的問題見 docs/phone-placement.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRecording, parseRecording, VIEW_CODES } from '../js/data/replay-core.js';
import { framingAdvice, FramingHint, hintCategory, LEGS_BLOCKED, LIE_DOWN, NO_PERSON, readyHint } from '../js/analysis/framing.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { viewRatio } from '../js/analysis/view.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { FramingSound } from '../js/ui/sound.js';
import { framingWords } from '../js/ui/speech-plan.js';
import { film, FRAME, hump, lunge, PHONES, pushup, session, shoot, squat, WIDE } from './person.mjs';

const NAMES = Object.keys(PHONES);
async function use(workout, options = {}, phone = '桌上', fps = 30) {
    const parsed = parseRecording(JSON.stringify(film(session(workout, options), PHONES[phone], { workout, fps })));
    return analyzeRecording(parsed, FRAME.w, FRAME.h, { workout });
}
// 一格一格跑（和鏡頭畫面一樣）：做完的每一下、當下跳出來的紅字 { id, t（秒） }
function live(workout, options, phone, fps = 15) {
    const { frames } = parseRecording(JSON.stringify(film(session(workout, options), PHONES[phone], { workout, fps }))), pipeline = new PosePipeline(), tracker = new WorkoutTracker(workout), shown = [];
    for (const f of frames) for (const e of tracker.update(pipeline.process(f.raw, f.t, FRAME.w, FRAME.h), f.t).form.started) shown.push({ id: e.id, t: f.t / 1000 });
    return { items: tracker.items, shown };
}
// 整個流程網站會唸的站位提示（接法和 js/pages/main.js 的 showHint 一樣），和做那幾下的期間畫面上亮過的橘色警告
function heard(workout, options, phone, fps = 15) {
    const { frames } = parseRecording(JSON.stringify(film(session(workout, options), PHONES[phone], { workout, fps }))), pipeline = new PosePipeline(), tracker = new WorkoutTracker(workout);
    const lying = !!tracker.counter.config.position, framing = new FramingHint(), said = [], warned = [];
    const sound = new FramingSound((name, text) => said.push(framingWords(name, text, lying)));
    for (const f of frames) {
        const pose = pipeline.process(f.raw, f.t, FRAME.w, FRAME.h), { count } = tracker.update(pose, f.t), planted = tracker.counter.posed === true;
        const hint = readyHint(framing.update(pose ? framingAdvice(pose.landmarks, FRAME.w / FRAME.h) : NO_PERSON, f.t), planted);
        const told = count.prompt && hint.kind === 'ok' ? { text: count.prompt, kind: count.promptKind } : hint;
        const down = !pose || planted || !lying || tracker.counter.config.position(pose) === null;
        const started = tracker.items.length > 0 || (workout === 'plank' && tracker.counter.best >= 3);
        sound.update(hintCategory(told.text, told.kind, hint.kind !== 'ok' || !lying ? null : down ? 'down' : 'up'), told.text, f.t, started);
        if (told.kind === 'warn' && told.text !== LEGS_BLOCKED.text) warned.push({ t: f.t / 1000, text: told.text });
    }
    const items = tracker.items, during = items.length ? warned.filter(w => w.t >= items[0].start && w.t <= items.at(-1).end) : [];
    return { said, during: [...new Set(during.map(w => w.text))] };
}
const errors = r => [...new Set(r.reps.flatMap(x => x.errors))].sort().join();
const say = (r, workout) => (workout === 'plank' ? r.reps.map(h => Math.floor(h.seconds) + ' 秒').join('、') || '沒有計時' : r.reps.length + ' 下') + (errors(r) ? '，報 ' + errors(r) : '');

for (const workout of ['squat', 'lunge', 'pushup', 'plank']) {
    test('真的用法：' + workout + ' 走到定位再做，手機四種高度、站近站遠、側面和斜 30°，次數都對、做對的不報錯', async () => {
        const wrong = [];
        // 4 公尺：骨架很小，12/23 以前側面站會整場當成沒有人
        for (const phone of NAMES) for (const [d, yaw] of [[2.5, 0], [4, 180], [3, 30]]) {
            const r = await use(workout, { d, yaw, n: workout === 'plank' ? 1 : 3 }, phone, 20);
            // 櫃子上斜 30° 拍、蹲到大腿平行：上身往前倒的時候軀幹在畫面上變短，看起來剛好在「正面」的分界（view.js 的比值 0.33），
            //   次數要對，看不看得到姿勢都可以（12/24 起模擬的人蹲到平行，以前只蹲到膝蓋 82°，還沒到分界）
            const border = workout === 'squat' && phone === '櫃子上' && yaw === 30;
            const ok = workout === 'plank' ? r.reps.length === 1 && r.reps[0].seconds >= 11 && r.reps[0].seconds <= 14.5 : r.reps.length === 3 && (border || r.reps.every(x => !x.front));
            if (!ok || errors(r)) wrong.push(`${phone} ${d} 公尺 ${yaw}°：${say(r, workout)}${r.reps.some(x => x.front) ? '（只數次數）' : ''}`);
        }
        assert.deepEqual(wrong, []);
    });
}

test('真的用法：故意做錯，側面拍每一下都抓得到，而且只報那一種', async () => {
    const wrong = [];
    for (const [workout, mistakes] of Object.entries({ squat: ['lean', 'heel'], lunge: ['lean', 'knee'], pushup: ['sag', 'pike'] })) {
        for (const mistake of mistakes) for (const phone of NAMES) {
            if (mistake === 'sag' && phone === '櫃子上') continue;   // 從上面往下拍，腰塌下去看起來比較小，常常抓不到（docs/phone-placement.md）
            const r = await use(workout, { mistake, n: 3 }, phone, 20), hit = r.reps.filter(x => x.errors.includes(mistake)).length;
            if (r.reps.length !== 3 || hit !== 3 || errors(r) !== mistake) wrong.push(`${workout} ${mistake} ${phone}：${say(r)}，抓到 ${hit} 下`);
        }
    }
    assert.deepEqual(wrong, []);
});

test('真的用法：面對手機、斜前面、斜後面做，次數照樣對（只數次數也可以）', async () => {
    const wrong = [];
    // 315°：走過來時背對手機、站好以後轉成斜的，肩膀在畫面上變窄；12/23 以前會以為還沒站好，漏掉前幾下
    for (const workout of ['squat', 'lunge', 'pushup']) for (const phone of ['地上', '椅子上', '桌上']) for (const yaw of [90, 60, 330, 315]) {
        const r = await use(workout, { d: 3, yaw, n: 3 }, phone, 20);
        if (r.reps.length !== 3 || errors(r)) wrong.push(`${workout} ${phone} ${yaw}°：${say(r)}`);
    }
    assert.deepEqual(wrong, []);
});

// 以前：斜 45° 蹲到底停一下，肩膀和腿的比例剛好和走路時面對手機一樣，被當成換了位置、站好了；
//   伏地挺身斜後面停在最低點，屁股離手太近，被當成手沒有撐在地上
test('真的用法：做到最低時停 1.5 秒，次數照樣對', async () => {
    const wrong = [];
    for (const workout of ['squat', 'lunge', 'pushup']) for (const phone of ['地上', '桌上']) for (const [d, yaw] of [[2.5, 0], [2.5, 45], [4, 45], [2.5, 315]]) {
        const r = await use(workout, { d, yaw, n: 3, hold: 1.5 }, phone, 15);
        if (r.reps.length !== 3 || errors(r)) wrong.push(`${workout} ${phone} ${d} 公尺 ${yaw}°：${say(r)}`);
    }
    assert.deepEqual(wrong, []);
});

// 以前：趴著就看塌腰、屁股太高。MM-Fit 真人的伏地挺身 65 組裡 50 組，趴下去準備或做完起身時跳出「屁股太高」，總結裡沒有
test('真的用法：趴下去準備、做完起身時屁股抬高，不跳紅字；面對手機撐棒式也不跳', () => {
    const wrong = [];
    for (const workout of ['pushup', 'plank']) for (const phone of ['地上', '桌上']) for (const yaw of [0, 90]) {
        const r = live(workout, { yaw, n: workout === 'plank' ? 1 : 3, bent: workout === 'plank' ? 0.6 : 1.5 }, phone);
        if (r.shown.length || r.items.some(x => x.errors.length)) wrong.push(`${workout} ${phone} ${yaw}°：跳出 ${r.shown.map(e => e.id + ' ' + e.t.toFixed(1) + ' 秒').join('、') || '—'}`);
    }
    assert.deepEqual(wrong, []);
});

// 以前：伏地挺身、棒式還站著就說「站好了」；棒式還在走就說「請側身」；做完走回手機按結束，每一組都唸「看不到腳，請往後退」；
//   面對手機趴著，整組都亮著「離太遠了」
test('真的用法：站位提示只唸該唸的，做的時候畫面上沒有站位的警告', () => {
    const near = ['看不到腳，請往後退'];   // 按開始時人還在手機旁邊（手機放地上時連屁股都看不到，那時候不說）
    for (const [workout, options, phone, want] of [
        ['squat', { d: 3 }, '桌上', [...near, '站好了']], ['squat', { d: 3, yaw: 90 }, '桌上', [...near, '站好了']],
        ['lunge', { d: 4, yaw: 45 }, '桌上', [...near, '站好了']], ['pushup', {}, '地上', [LIE_DOWN, '趴好了']],
        ['pushup', { yaw: 90 }, '桌上', [...near, LIE_DOWN, '趴好了']], ['plank', {}, '地上', [LIE_DOWN, '趴好了']]
    ]) {
        const r = heard(workout, { n: workout === 'plank' ? 1 : 3, ...options }, phone), name = [workout, phone, options.yaw || 0].join(' ');
        assert.deepEqual(r.said, want, name);
        assert.deepEqual(r.during, [], name);
    }
    // 面對手機撐棒式也計時（12/23）：不叫他側身。離太近、手拍不到，撐了一陣子還是看不出來才說「請側身」
    assert.deepEqual(heard('plank', { n: 1, yaw: 90, d: 3.2 }, '桌上'), { said: [...near, LIE_DOWN, '趴好了'], during: [] });
    assert.deepEqual(heard('plank', { n: 1, yaw: 90, d: 2.3 }, '桌上').said.slice(0, 4), [...near, LIE_DOWN, '趴好了', '請側身']);
});

// 以前：斜著拍、面對手機做伏地挺身時，當下跳出紅字，總結卻什麼都沒寫
test('真的用法：當下跳出來的紅字，和總結記的是同一件事', () => {
    const wrong = [];
    for (const [workout, mistakes] of Object.entries({ squat: ['lean', 'heel'], lunge: ['lean', 'knee'], pushup: ['sag', 'pike'] })) {
        for (const mistake of [null, ...mistakes]) for (const phone of ['地上', '椅子上']) for (const yaw of [0, 345, 45, 90]) {
            const { items, shown } = live(workout, { yaw, mistake, n: 3 }, phone), name = `${workout} ${mistake || '做對'} ${phone} ${yaw}°`;
            // 紅字還亮著時，下一下同一種錯誤不會再跳一次：只看第一次出現在哪一下
            for (const e of shown) if (!items.some(r => e.t >= r.start && e.t <= r.end && r.errors.includes(e.id))) wrong.push(`${name}：${e.t.toFixed(1)} 秒跳出 ${e.id}，總結沒有`);
            for (const id of new Set(items.flatMap(r => r.errors))) if (!shown.some(e => e.id === id)) wrong.push(`${name}：總結有 ${id}，當下沒說`);
        }
    }
    assert.deepEqual(wrong, []);
});

// 以前：手機放地上、2 公尺外，正側面站著比值 0.29，斜 15° 就變成正面
test('拍攝方向：手機放高放低、站近站遠，同一個方向量到的比值一樣', () => {
    const lm = (pose, yaw, d, phone) => shoot(pose, { x: 0, z: d, yaw }, PHONES[phone]).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
    for (const [yaw, want] of [[0, 0], [15, 0.15], [30, 0.29], [45, 0.41], [60, 0.5], [90, 0.57]]) for (const phone of NAMES) for (const d of [2, 3]) {
        const r = viewRatio(lm(squat(), yaw, d, phone), FRAME.w, FRAME.h);
        assert.ok(Math.abs(r - want) < 0.03, `${phone} ${d} 公尺 ${yaw}°：${r.toFixed(3)}，應該約 ${want}`);
    }
    // 做到最低、上身前傾時也不會跳成正面
    for (const pose of [squat({ knee: 80 }), lunge({ u: 1 })]) for (const phone of NAMES) assert.ok(viewRatio(lm(pose, 0, 2, phone), FRAME.w, FRAME.h) < 0.12, phone);
    // 趴著、手機放在櫃子上往下拍：左右肩膀一高一低不是正面
    const lying = shoot(pushup(), { x: -0.65, z: 2, yaw: 0 }, PHONES.櫃子上).map(([x, y, z, visibility]) => ({ x, y, z, visibility }));
    assert.ok(viewRatio(lying, FRAME.w, FRAME.h) < 0.2);
});

test('走到定位的路上、走回來時：骨架不會不見（變小很快也不是鬼骨架），走路不算次數', async () => {
    for (const phone of NAMES) for (const d of [3, 4]) {
        const r = await use('squat', { d, n: 0, settle: 3 }, phone);
        assert.equal(r.reps.length, 0, phone);
        // 站好（側面）的最後 2 秒：人一直都在，方向是側面。走過去 (d - 0.5) / 1.1 秒，前面按開始、轉身 2.3 秒，到了再轉身 0.8 秒
        const arrive = 2.3 + (d - 0.5) / 1.1 + 0.8, still = Array.from(r.t, (t, i) => i).filter(i => r.t[i] > arrive + 1.2 && r.t[i] < arrive + 3);
        assert.ok(still.length > 40);
        assert.ok(still.every(i => r.present[i]), `${phone} ${d} 公尺：站好以後還有 ${still.filter(i => !r.present[i]).length} 格當成沒有人`);
        assert.ok(still.every(i => VIEW_CODES[r.view[i]] === 'side'), phone + ' ' + d + ' 公尺：不是側面');
    }
});

// 12/24：照論文「手機橫放在地上」的擺法試，站 2 公尺時頭和肩膀在畫面外，看不出從哪個方向拍；以前一直等，第一下白做
test('手機橫放在地上：站著的時候看不到肩膀，側面深蹲第一下也要算', async () => {
    const at = { x: 0, z: 2, yaw: 0 }, still = sec => [sec, () => ({ pose: squat(), ...at })];
    const rep = [2.4, u => ({ pose: squat({ knee: 174 - 116 * hump(u) }), ...at })];
    const recording = film([still(2.5), rep, still(0.3), rep, still(0.3), rep, still(1.5)], { h: 0.1, pitch: 12 }, { workout: 'squat', frame: WIDE });
    const shoulders = recording.frames[30].landmarks.slice(11, 13);
    assert.ok(shoulders.every(p => p[1] < 0), '站著的時候肩膀在畫面上面');
    const r = await analyzeRecording(parseRecording(JSON.stringify(recording)), WIDE.w, WIDE.h, { workout: 'squat' });
    assert.equal(r.reps.length, 3);
    assert.ok(r.reps.every(x => !x.front && x.depth === 'good'), JSON.stringify(r.reps.map(x => [x.depth, x.front])));
});
