// 照真的用法走一遍（12/23）：模擬的人（person.mjs）在手機旁邊按開始 → 走到定位 → 做 → 走回來按結束，經過網站完整的處理
//   手機放地上、椅子上、桌上、櫃子上；站近、站遠；正側面、斜一點。找到過的問題見 docs/phone-placement.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRecording, parseRecording, VIEW_CODES } from '../js/data/replay-core.js';
import { viewRatio } from '../js/analysis/view.js';
import { film, FRAME, lunge, PHONES, pushup, session, shoot, squat } from './person.mjs';

const NAMES = Object.keys(PHONES);
async function use(workout, options = {}, phone = '桌上', fps = 30) {
    const parsed = parseRecording(JSON.stringify(film(session(workout, options), PHONES[phone], { workout, fps })));
    return analyzeRecording(parsed, FRAME.w, FRAME.h, { workout });
}
const errors = r => [...new Set(r.reps.flatMap(x => x.errors))].sort().join();
const say = (r, workout) => (workout === 'plank' ? r.reps.map(h => Math.floor(h.seconds) + ' 秒').join('、') || '沒有計時' : r.reps.length + ' 下') + (errors(r) ? '，報 ' + errors(r) : '');

for (const workout of ['squat', 'lunge', 'pushup', 'plank']) {
    test('真的用法：' + workout + ' 走到定位再做，手機四種高度、站近站遠、側面和斜 30°，次數都對、做對的不報錯', async () => {
        const wrong = [];
        // 4 公尺：骨架很小，12/23 以前側面站會整場當成沒有人
        for (const phone of NAMES) for (const [d, yaw] of [[2.5, 0], [4, 180], [3, 30]]) {
            const r = await use(workout, { d, yaw, n: workout === 'plank' ? 1 : 3 }, phone, 20);
            const ok = workout === 'plank' ? r.reps.length === 1 && r.reps[0].seconds >= 11 && r.reps[0].seconds <= 14.5 : r.reps.length === 3 && r.reps.every(x => !x.front);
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
