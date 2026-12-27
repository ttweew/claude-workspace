// 一下都沒數到時說出為什麼（12/22，js/analysis/empty-set.js）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SetWatch, whyEmpty } from '../js/analysis/empty-set.js';
import { TOO_FAR } from '../js/analysis/framing.js';
import { SQUAT_CONFIG } from '../js/analysis/squat.js';
import { PUSHUP_CONFIG } from '../js/analysis/workouts.js';

const OK = { text: '已偵測到全身', kind: 'ok' }, FAR = { text: '看不到腳，請再往後退一點', kind: 'warn' }, NEAR = { text: '太近了，請往後退，讓全身入鏡', kind: 'warn' };
// parts：[毫秒, 這一段每一格看到什麼（或 i => …）]
function watch(...parts) {
    const w = new SetWatch();
    let t = 0;
    for (const [ms, input] of parts) for (let end = t + ms, i = 0; t < end; t += 33, i++) w.add(typeof input === 'function' ? input(i) : input, t);
    return w;
}
const id = (w, workout, config) => whyEmpty(w, workout, config)?.id ?? null;
const side = value => ({ person: true, hint: OK, view: 'side', value });

test('照順序找第一個卡住的地方：沒有人 → 沒有全身 → 沒趴下 → 面對鏡頭 → 動作', () => {
    assert.equal(id(watch([12000, { person: false }], [3000, side(170)]), 'squat', SQUAT_CONFIG), 'nobody');
    assert.equal(id(watch([10000, { person: true, hint: FAR }]), 'squat', SQUAT_CONFIG), 'cut');
    assert.equal(id(watch([10000, { person: true, hint: OK, view: 'side', posed: false }]), 'pushup', PUSHUP_CONFIG), 'stand');
    assert.equal(id(watch([10000, { person: true, hint: OK, view: 'front', value: null }]), 'pushup', PUSHUP_CONFIG), 'front');
    assert.equal(whyEmpty(watch([10000, { person: true, hint: OK, view: 'front', value: null }]), 'squat', SQUAT_CONFIG).title, '面對鏡頭比較難數到', '深蹲面對鏡頭也會數，不能說一定要側面');
    assert.equal(id(watch([10000, side(null)]), 'plank'), 'bent');
    // 手撐桌子、面對手機看起來像站著（12/27）：要說從側面拍。棒式沒有這種做法
    const up = [10000, { person: true, hint: OK, view: 'front', posed: false }];
    assert.match(whyEmpty(watch(up), 'pushup', PUSHUP_CONFIG).text, /桌子.*側面/);
    assert.doesNotMatch(whyEmpty(watch(up), 'plank').text, /桌子/);
});

test('動作做不到位：寫最低（最直）到幾度、門檻是幾度，和計次的門檻一樣', () => {
    const wave = (hi, lo) => i => side((hi + lo) / 2 + (hi - lo) / 2 * Math.cos(i / 15));
    const shallow = whyEmpty(watch([10000, wave(170, 138.4)]), 'squat', SQUAT_CONFIG);
    assert.equal(shallow.id, 'shallow');
    assert.equal(shallow.text, '最低到 138°，彎到 ' + SQUAT_CONFIG.down + '° 以下、再伸直才算一下。');
    const bent = whyEmpty(watch([10000, wave(133, 90)]), 'pushup', PUSHUP_CONFIG);
    assert.deepEqual([bent.id, bent.text], ['bent-top', '最直到 133°，回到 ' + PUSHUP_CONFIG.up + '° 以上才算一下。']);
    assert.equal(id(watch([10000, wave(170, 90)]), 'squat', SQUAT_CONFIG), 'none');
    assert.equal(id(watch([10000, side(168)]), 'squat', SQUAT_CONFIG), 'none', '一直站著：不是蹲不夠低');
});

test('每一下都太淺、沒有算（12/27）：寫一共幾下，正面、側面都一樣；沒拍到人、沒拍到全身的先說', () => {
    const say = (w, n) => whyEmpty(w, 'squat', SQUAT_CONFIG, undefined, false, n);
    for (const view of ['front', 'side']) {
        const why = say(watch([10000, { person: true, hint: OK, view, value: view === 'side' ? 128 : null }]), 5);
        assert.equal(why.id, 'misses', view);
        assert.match(why.title, /5 下/);
        assert.doesNotMatch(why.text, /°/, '最低 128° 已經過了門檻（是太快才沒算），不能說還差幾度');
    }
    assert.match(say(watch([10000, i => side(155 + 16 * Math.cos(i / 15))]), 5).text, /^最低到 139°，彎到 135° 以下/);
    assert.equal(say(watch([10000, { person: true, hint: FAR }]), 5).id, 'cut');
    assert.equal(say(watch([10000, side(170)]), 0).id, 'none');
});

test('一直站太遠（12/27）：請他往前，不能叫他往後退', () => {
    const far = watch([10000, { person: true, hint: TOO_FAR }]);
    for (const [workout, config, auto] of [['squat', SQUAT_CONFIG, false], ['free', {}, true]]) {
        const w = whyEmpty(far, workout, config, undefined, auto);
        assert.equal(w.id, 'far');
        assert.match(w.steps[0], /往前/);
        assert.doesNotMatch(w.title + w.text + w.steps.join(''), /往後/);
    }
    // 大部分時間是看不到腳：照舊請他往後退
    assert.match(whyEmpty(watch([3000, { person: true, hint: TOO_FAR }], [7000, { person: true, hint: FAR }]), 'squat', SQUAT_CONFIG).steps[0], /往後退/);
});

test('最常出現的站位提示寫出來，用語音的短句', () => {
    const w = watch([3000, { person: true, hint: NEAR }], [7000, { person: true, hint: FAR }]);
    assert.equal(whyEmpty(w, 'squat', SQUAT_CONFIG, t => t.slice(0, 4)).text, '最常出現的提示是「看不到腳」。');
});

test('太短、自由模式不說；切到別的 App 的時間不算；重新開始歸零', () => {
    assert.equal(id(watch([5000, { person: false }]), 'squat', SQUAT_CONFIG), null);
    assert.equal(id(watch([12000, { person: false }]), 'free'), null);
    const w = new SetWatch();
    w.add({ person: false }, 0);
    w.add({ person: false }, 600000);
    assert.equal(w.ms.total, 300);
    const again = watch([12000, { person: false }]);
    again.reset();
    assert.deepEqual([again.ms.total, again.low, again.topHint], [0, null, '']);
});

test('AI 全自動一直沒有認出來（12/27）：還在自由模式也說為什麼；先看有沒有人、有沒有全身，再說怎麼選動作', () => {
    const why = (...parts) => whyEmpty(watch(...parts), 'free', {}, undefined, true);
    const free = view => ({ person: true, hint: OK, view, value: null });
    assert.equal(why([12000, { person: false }]).id, 'nobody');
    assert.equal(why([12000, { person: true, hint: FAR }]).id, 'cut');
    const front = why([12000, free('front')]), side = why([12000, free('side')]);
    assert.deepEqual([front.id, side.id], ['unknown', 'unknown']);
    assert.match(front.steps[0], /側面/);
    assert.doesNotMatch(side.steps[0], /側面/, '已經側面了，不能再叫他側面');
    for (const w of [front, side]) assert.match(w.steps[1], /首頁直接選動作/);
    assert.equal(why([5000, free('side')]), null, '開一下就關掉的不說');
    assert.equal(id(watch([12000, free('side')]), 'free'), null, '沒開 AI 全自動的自由模式：本來就不數');
});
