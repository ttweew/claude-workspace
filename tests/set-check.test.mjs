// 實測的一組拍得好不好、要不要重錄（12/23，js/analysis/set-check.js）
import test from 'node:test';
import assert from 'node:assert/strict';
import { setNote, SET_CHECK } from '../js/analysis/set-check.js';
import { SetWatch } from '../js/analysis/empty-set.js';
import { spokenHint } from '../js/ui/speech-plan.js';

const OK = { text: '已偵測到全身', kind: 'ok' }, FEET = { text: '看不到腳，請再往後退一點', kind: 'warn' };
const good = { person: true, hint: OK, view: 'side' };
// parts：[毫秒, 這一段每一格看到什麼]
function note(...parts) {
    const w = new SetWatch();
    let t = 0;
    for (const [ms, frame] of parts) for (const end = t + ms; t < end; t += 33) w.add(frame, t);
    return setNote(w, spokenHint);
}

test('拍得好：不說話；斜側面也可以', () => {
    assert.equal(note([20000, good]), '');
    assert.equal(note([20000, { ...good, view: 'oblique' }]), '');
    // 站著趴下去的幾秒（還沒趴好）不算；不到兩成也不說
    assert.equal(note([5000, { ...good, view: 'front', posed: false }], [15000, good]), '');
    assert.equal(note([2 * 1900, { person: true, hint: FEET }], [2 * 8100, good]), '');
});

test('兩成以上的時間拍不好：說多少、哪裡不好、再錄一次；先說最前面的那一個', () => {
    const again = '。調整好，按同一組再錄一次';
    assert.match(note([7000, { person: true, hint: FEET }], [13000, good]), new RegExp('^有 3[45]% 的時間看不到腳，請往後退' + again + '$'));
    assert.match(note([6000, { person: false }], [7000, { person: true, hint: FEET }], [7000, good]), new RegExp('^有 (29|30)% 的時間看不到人' + again + '$'));
    assert.match(note([10000, { ...good, view: 'front' }], [10000, good]), new RegExp('^有 (49|50)% 的時間不是側面，看不到姿勢' + again + '$'));
    assert.equal(note([20000, { person: false }]), '有 100% 的時間看不到人' + again);
    // 「偵測中」這種沒有提示可以說的：寫沒有拍到全身
    assert.match(note([10000, { person: true, hint: { text: '偵測中…', kind: '' } }], [10000, good]), /^有 (49|50)% 的時間沒有拍到全身/);
});

test('按錯、馬上停：不說', () => {
    assert.equal(note([SET_CHECK.minMs - 200, { person: false }]), '');
});
