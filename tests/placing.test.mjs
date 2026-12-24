// 教人擺手機、站好（12/22，js/analysis/placing.js、js/platform/tilt.js）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Placing, PLACING } from '../js/analysis/placing.js';
import { screenPitch, cameraPitch, cameraRoll, upright, TILT, TiltSensor } from '../js/platform/tilt.js';
import { phoneTilt } from '../js/analysis/calibrate.js';
import { NO_PERSON } from '../js/analysis/framing.js';

const OK = { text: '已偵測到全身', kind: 'ok' }, CLOSE = { text: '太近了，請往後退，讓全身入鏡', kind: 'warn' };
const SQUAT = { frontCounts: true }, PUSHUP = { lying: true };
// 一段一段的情況（每格 33 毫秒）→ 每一格的結果
function play(kind, parts) {
    const p = new Placing(), out = [];
    let t = 0;
    p.start(kind);
    for (const [ms, input] of parts) for (let end = t + ms; t < end; t += 33) out.push({ t, ...p.update(input, t) });
    return out;
}
const states = out => out.map(x => x.state).filter((s, i, a) => s !== a[i - 1]);
const steps = x => x.checks.map(c => c.id + ':' + c.state).join(' ');
const says = out => out.filter(x => x.state === 'show').map(x => x.say).filter((s, i, a) => s !== a[i - 1]);

test('一開鏡頭就站好的人看不到：不出現、不擋', () => {
    assert.deepEqual(states(play(SQUAT, [[300, { advice: { text: '偵測中…', kind: '' }, view: null }], [3000, { advice: OK, view: 'side' }]])), ['wait', 'done']);
});

test('還沒站好：0.8 秒後出現，站好變綠一下再收起來，這次開鏡頭不再出現；說的話和語音同一句', () => {
    const out = play(SQUAT, [[2000, { advice: NO_PERSON, view: null }], [1500, { advice: CLOSE, tell: '太近了，請往後退', view: null }], [3000, { advice: OK, view: 'side' }], [3000, { advice: NO_PERSON, view: null }]]);
    assert.deepEqual(states(out), ['wait', 'show', 'cheer', 'done']);
    const shown = out.find(x => x.state === 'show'), cheer = out.find(x => x.state === 'cheer');
    assert.ok(shown.t >= PLACING.waitMs && shown.t < PLACING.waitMs + 70);
    assert.ok(cheer.t >= 3500 + PLACING.okMs && cheer.t < 3500 + PLACING.okMs + 70);
    assert.deepEqual([steps(shown), steps(cheer)], ['body:now side:next', 'body:done side:done']);
    // 站好了、還在等 0.5 秒確認的那一下不說話（不要又叫他做什麼）
    assert.deepEqual([...says(out), cheer.say], ['站進框裡', '太近了，請往後退', '', '站好了，開始吧']);
});

test('開著鏡頭換動作（12/23）：站著換成趴著的，人形框馬上出現；本來就趴好的、換成站著的照舊', () => {
    const lying = { lying: true, frontCounts: true, changed: true };
    const up = play(lying, [[500, { advice: OK, view: 'side', posed: false }], [3000, { advice: OK, view: 'side', posed: true }]]);
    assert.deepEqual([states(up), says(up)[0]], [['show', 'cheer', 'done'], '側面趴下，手撐好']);
    assert.deepEqual(states(play(lying, [[3000, { advice: OK, view: 'side', posed: true }]])), ['wait', 'done'], '伏地挺身換棒式：本來就趴著');
    const stand = play({ ...SQUAT, changed: true }, [[2000, { advice: CLOSE, view: null }]]);
    assert.deepEqual([states(stand), stand.find(x => x.state === 'show').t >= PLACING.waitMs], [['wait', 'show'], true]);
});

test('面對手機：深蹲提醒側身 6 秒，之後照他的；伏地挺身一定要側面；轉過來就好了', () => {
    const face = [[1000, { advice: NO_PERSON, view: null }], [9000, { advice: OK, view: 'front' }]];
    const squat = play(SQUAT, face), at = squat.find(x => x.state === 'cheer').t;
    assert.ok(at >= 1000 + PLACING.giveUpMs && at < 1000 + PLACING.giveUpMs + PLACING.okMs + 70, String(at));
    assert.deepEqual(says(squat), ['站進框裡', '側身站，才看得出蹲多深', '']);
    const pushup = play(PUSHUP, face);
    assert.deepEqual([states(pushup), says(pushup)], [['wait', 'show'], ['站進框裡', '轉成側面，才數得到']]);
    const turned = play(PUSHUP, [...face, [1500, { advice: OK, view: 'oblique' }]]);
    assert.deepEqual([states(turned), turned.find(x => x.state === 'cheer').say], [['wait', 'show', 'cheer', 'done'], '趴好了，開始吧']);
});

test('影子跟練要看著螢幕做：面對手機也可以，沒有「側身」那一步，站進框裡就好', () => {
    const face = { advice: OK, view: 'front', anyView: true };
    assert.deepEqual(states(play(SQUAT, [[3000, face]])), ['wait', 'done'], '本來就站好：不出現');
    const out = play(SQUAT, [[2000, { advice: NO_PERSON, view: null, anyView: true }], [3000, face]]), cheer = out.find(x => x.state === 'cheer');
    assert.deepEqual([states(out), says(out), steps(cheer), cheer.say], [['wait', 'show', 'cheer', 'done'], ['站進框裡', ''], 'body:done', '站好了，開始吧']);
});

test('趴著做的動作：站著全身入鏡還不算，叫他側面趴下', () => {
    const out = play(PUSHUP, [[2000, { advice: OK, view: 'side', posed: false }], [2000, { advice: OK, view: 'side' }]]);
    assert.deepEqual([states(out), says(out)], [['wait', 'show', 'cheer', 'done'], ['側面趴下，手撐好', '']]);
    assert.equal(steps(out.find(x => x.state === 'show')), 'body:now side:next');
});

test('手機斜了：排第一步、說往哪一邊；沒有感測器（電腦）就沒有這一步；6 秒還沒改就照他的', () => {
    const out = play(SQUAT, [[2000, { advice: CLOSE, view: null, pitch: -22 }], [2000, { advice: OK, view: 'side', pitch: -4 }]]);
    assert.deepEqual(states(out), ['wait', 'show', 'cheer', 'done']);
    const bad = out.find(x => x.state === 'show');
    assert.deepEqual([bad.say, bad.tilted, steps(bad)], ['手機往下斜了，立直一點', true, 'upright:now body:next side:next']);
    assert.ok(out.filter(x => x.state !== 'show').every(x => !x.tilted));
    const up = play(SQUAT, [[1500, { advice: OK, view: 'side', pitch: 40 }]]).pop();
    assert.deepEqual([up.say, steps(up)], ['手機往上仰太多，立直一點', 'upright:now body:done side:done']);
    assert.equal(play(SQUAT, [[1500, { advice: CLOSE, view: null }]]).pop().checks.length, 2);
    const kept = play(SQUAT, [[9000, { advice: OK, view: 'side', pitch: 40 }]]);
    assert.deepEqual([states(kept), steps(kept.find(x => x.state === 'cheer'))], [['wait', 'show', 'cheer', 'done'], 'upright:next body:done side:done']);
});

test('已經開始做了就收起來；自由模式不出現', () => {
    assert.deepEqual(states(play(SQUAT, [[1500, { advice: CLOSE, view: null }], [100, { advice: CLOSE, view: null, started: true }], [2000, { advice: CLOSE, view: null }]])), ['wait', 'show', 'done']);
    assert.equal(new Placing().update({ advice: CLOSE, view: null }, 5000).state, 'done');
});

test('手機的角度：立直是 0（直拿、橫拿都是），往後仰是正的、往前傾是負的；後鏡頭相反；門檻兩邊', () => {
    const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, a + ' ≠ ' + b);
    near(screenPitch(90, 0), 0); near(screenPitch(75, 0), 15); near(screenPitch(110, 0), -20); near(screenPitch(0, 0), 90);
    near(screenPitch(0, 90), 0); near(screenPitch(0, -75), 15);      // 橫拿
    near(cameraPitch(screenPitch(75, 0), false), -15);
    for (const bad of [[null, 0], [undefined, undefined], ['90', 0], [NaN, 0]]) assert.equal(screenPitch(...bad), null);
    assert.deepEqual([upright(null), upright(-TILT.down), upright(-TILT.down - 0.1), upright(TILT.up), upright(TILT.up + 0.1)], [null, true, false, true, false]);
});

test('手機左右歪幾度（先只記著）：立直是 0；手機頂端往人的右邊倒 10°，前鏡頭 +10、後鏡頭 -10；橫拿照畫面算；躺太平不算', () => {
    const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, a + ' ≠ ' + b);
    for (const front of [true, false]) {
        near(cameraRoll(90, 0, 0, front), 0);
        near(cameraRoll(70, 0, 0, front), 0);           // 往後仰，左右沒有歪
        near(cameraRoll(0, -90, 90, front), 0);         // 橫拿（往左轉 90°）
        near(cameraRoll(0, 90, 270, front), 0);         // 橫拿（往右轉 90°）
    }
    // 頂端往人的右邊倒：從手機看出去，人是往左轉回來的，畫面裡的人往右倒（前鏡頭）
    near(cameraRoll(80, 90, 0, true), 10);
    near(cameraRoll(80, 90, 0, false), -10);
    near(cameraRoll(80, -90, 0, true), -10);
    // 和站直時用身體量的同一個方向：畫面裡髖部在腳踝右邊是正的（calibrate.js）
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 })), put = (i, x, y) => { lm[i] = { x, y, visibility: 1 }; };
    const lean = Math.tan(10 * Math.PI / 180) * 0.4;
    put(23, 0.5 + lean, 0.4); put(24, 0.5 + lean, 0.4); put(27, 0.5, 0.8); put(28, 0.5, 0.8);
    near(phoneTilt({ landmarks: lm, width: 100, height: 100 }), 10);
    for (const bad of [[null, 0, 0], ['80', 0, 0], [10, 5, 0]]) assert.equal(cameraRoll(...bad, true), null);
});

test('感測器：Android 直接有數字；iPhone 按了同意才有、不同意就算了；太久沒更新就當作沒有；電腦不聽也不問', async () => {
    const fake = permission => {
        const heard = {}, saved = {}, win = { performance: { now: () => win.t }, t: 0, localStorage: { getItem: k => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; }, removeItem: k => { delete saved[k]; } }, addEventListener: (k, f) => { heard[k] = f; }, removeEventListener: k => { delete heard[k]; } };
        win.DeviceOrientationEvent = permission === null ? function () {} : Object.assign(function () {}, { requestPermission: async () => permission });
        return { win, heard };
    };
    const android = fake(null), a = new TiltSensor(android.win, true);
    assert.equal(a.needsAsk, false);
    await a.start();
    android.heard.deviceorientation({ beta: 80, gamma: 0 });
    assert.ok(Math.abs(a.value - 10) < 0.01);
    assert.deepEqual(a.phonePose(true), { pitch: 10, roll: 0 });
    android.heard.deviceorientation({ beta: 84, gamma: 90 });
    assert.deepEqual([a.phonePose(true).roll, a.phonePose(false).roll], [6, -6]);
    android.heard.deviceorientation({ beta: 80, gamma: 0 });
    android.win.t = 2500;
    assert.equal(a.value, null, '2 秒沒更新');
    assert.equal(a.phonePose(true), null);
    a.stop();
    assert.equal(android.heard.deviceorientation, undefined);
    for (const [answer, granted, still] of [['granted', true, false], ['denied', false, false], ['prompt', false, true]]) {
        const iphone = fake(answer), s = new TiltSensor(iphone.win, true);
        await s.start();
        assert.equal(s.needsAsk, true, '還沒問、也沒有數字');
        await s.start({ ask: true });
        assert.deepEqual([s.granted, s.needsAsk], [granted, still], answer);
        assert.equal(new TiltSensor(iphone.win, true).remembered, granted, '同意過的下次開鏡頭直接要');
        // 有數字了就不用問（將來 Android 也要問、但使用者早就允許的）
        iphone.heard.deviceorientation({ beta: 90, gamma: 0 });
        assert.equal(s.needsAsk, false);
    }
    // 不是使用者按下去的（換鏡頭）：瀏覽器丟錯誤，當作還沒問，按鈕還在
    const late = fake('granted');
    late.win.DeviceOrientationEvent.requestPermission = async () => { throw new Error('NotAllowedError'); };
    const l = new TiltSensor(late.win, true);
    await l.start({ ask: true });
    assert.equal(l.needsAsk, true);
    // 電腦：不聽、不問（Chrome 電腦版也有 requestPermission，但沒有感測器）
    const desktop = fake('granted'), pc = new TiltSensor(desktop.win, false);
    await pc.start({ ask: true });
    assert.deepEqual([pc.needsAsk, pc.value, desktop.heard.deviceorientation], [false, null, undefined]);
});
