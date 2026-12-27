// 語音對話教練（12/1，js/analysis/voice-intent.js）：一句話（語音辨識的文字）→ 要做的事
//   沒叫「教練」不理；各種說法；「結束錄影」不是結束運動、「關掉影子」不是打開；問次數時講到動作不會換動作；奇怪的輸入
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIntent, afterWake, workoutIn, HELP_TEXT, WAKE_WORDS } from '../js/analysis/voice-intent.js';

const type = text => (parseIntent(text) || {}).type;

test('要先叫「教練」：旁邊的人講話、自己數數、手機自己講的次數都不理', () => {
    for (const text of ['幾下了', '一二三四', '深蹲 8 下', '開始錄影', '結束', '', '   ']) assert.equal(parseIntent(text), null, text);
    assert.equal(afterWake('教練，幾下了？'), '幾下了？');
    assert.equal(afterWake('好 教練 換伏地挺身'), '換伏地挺身');
    assert.equal(afterWake(null), null);
    assert.equal(afterWake(42), null);
    // 只叫了「教練」：回應「我在」
    assert.deepEqual(parseIntent('教練'), { type: 'wake' });
    assert.deepEqual(parseIntent('教練。'), { type: 'wake' });
    // 同音、簡體也算
    for (const w of WAKE_WORDS) assert.equal(type(w + '幾下了'), 'count', w);
    // 回答「你會什麼」不能講「教練」（不然手機自己講的會被聽到）
    assert.equal(afterWake(HELP_TEXT), null);
});

test('各種說法', () => {
    const cases = {
        count: ['教練幾下了', '教練，我做了幾下？', '教練 現在多少下', '教練做幾次了', '教練數到哪了', '教練深蹲幾下了'],
        time: ['教練撐了幾秒', '教練我撐多久了', '教練幾秒了'],
        report: ['教練我做得怎樣', '教練表現如何', '教練我做得好嗎', '教練分數多少', '教練哪裡不對'],
        help: ['教練你會什麼', '教練可以說什麼', '教練怎麼用'],
        repeat: ['教練再說一次', '教練我沒聽清楚'],
        skip: ['教練跳過休息', '教練不休息了', '教練我不用休息', '教練跳過', '教練開始下一輪'],
        finish: ['教練結束', '教練我做完了', '教練不做了', '教練收工', '教練我要休息了'],
        unknown: ['教練今天天氣好嗎', '教練蘋果']
    };
    for (const [want, list] of Object.entries(cases)) for (const text of list) assert.equal(type(text), want, text);
    // 講到休息的只跳過休息；只說跳過的，正在做就是跳過這一項（12/27）
    for (const text of ['教練跳過休息', '教練不休息了', '教練我不用休息', '教練開始下一輪']) assert.deepEqual(parseIntent(text), { type: 'skip', rest: true }, text);
    for (const text of ['教練跳過', '教練跳過這一項', '教練，這個我做不到，跳過']) assert.deepEqual(parseIntent(text), { type: 'skip', rest: false }, text);
});

test('錄影、影子、換動作：順序對（「結束錄影」是停錄影，「關掉影子」是關掉）', () => {
    for (const text of ['教練開始錄影', '教練錄影', '教練幫我錄起來', '教練開錄']) assert.deepEqual(parseIntent(text), { type: 'record', on: true }, text);
    for (const text of ['教練停止錄影', '教練結束錄影', '教練停錄', '教練錄好了', '教練關掉錄影']) assert.deepEqual(parseIntent(text), { type: 'record', on: false }, text);
    for (const text of ['教練打開影子', '教練開影子', '教練我要跟著影子做', '教練影子打開']) assert.deepEqual(parseIntent(text), { type: 'shadow', on: true }, text);
    for (const text of ['教練關掉影子', '教練影子關掉', '教練不要影子']) assert.deepEqual(parseIntent(text), { type: 'shadow', on: false }, text);
    const workouts = { '教練換伏地挺身': 'pushup', '教練改做棒式': 'plank', '教練我要做弓箭步': 'lunge', '教練換成深蹲': 'squat', '教練切到自由模式': 'free',
        '教練換俯地挺身': 'pushup', '教練換平板支撐': 'plank', '教練來做弓步': 'lunge' };
    for (const [text, id] of Object.entries(workouts)) assert.deepEqual(parseIntent(text), { type: 'workout', id }, text);
    // 問次數時講到動作：不是換動作
    assert.equal(type('教練伏地挺身做了幾下'), 'count');
    assert.equal(type('教練棒式撐多久了'), 'time');
    assert.equal(workoutIn('隨便講講'), null);
});

test('奇怪的輸入不會出錯', () => {
    for (const text of [undefined, null, 0, {}, [], 'constructor', '教練constructor', '教練__proto__', '教練'.repeat(500)]) {
        const r = parseIntent(text);
        assert.ok(r === null || typeof r.type === 'string', String(text).slice(0, 20));
    }
    assert.equal(type('教練constructor'), 'unknown');
});
