// 運動總結（js/analysis/session.js）：次數、深度、錯誤統計、和上一次比較、紀錄
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSynced, saveSynced } from '../js/cloud/sync.js';
import { HISTORY_MAX, summarize, compare, describe, saveSession, loadHistory, clearHistory, validSession, shortLine, autoList, AUTO_LIST_MAX, frontCount, judgedCount } from '../js/analysis/session.js';
import { formatSeconds } from '../js/analysis/workouts.js';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const rep = (min, depth, errors = [], start = 0, end = 2.4) => ({ min, depth, errors, start, end });

test('深蹲：次數、深度、最低和平均角度、每下秒數、錯誤統計', () => {
    const s = summarize('squat', [rep(85, 'good'), rep(100, 'close', ['lean']), rep(88, 'good', ['lean', 'heel']), rep(120, 'shallow')], 0, 120000);
    assert.equal(s.count, 4);
    assert.deepEqual([s.good, s.close, s.shallow, s.clean], [2, 1, 1, 2]);
    assert.equal(s.best, 85);
    assert.equal(s.average, 98);
    assert.equal(s.tempo, 2.4);
    assert.deepEqual(s.errors, { lean: 2, heel: 1 });
    assert.equal(s.minutes, 2);
    const lines = describe(s);
    assert.equal(lines[0], '深蹲 4 下：到位 2、再低一點 1、太淺 1');
    assert.equal(lines[2], '要注意：上身前傾 2 下、腳跟離地 1 下');
});

// 正面也數（12/14）的一下：沒有角度、深度，也沒判斷錯誤
const frontRep = (start = 0, end = 1.6) => ({ min: null, depth: null, errors: [], start, end, front: true });

test('正面也數：總結另外記正面數的下數；到位、最低和平均角度、沒有錯誤的只算側面數的', () => {
    const s = summarize('squat', [rep(80, 'good'), rep(120, 'shallow', ['lean']), frontRep(), frontRep(0, 2)], 0, 60000);
    assert.deepEqual([s.count, s.front, s.good, s.close, s.shallow, s.best, s.average, s.clean], [4, 2, 1, 0, 1, 80, 100, 1]);
    assert.equal(s.tempo, 2.1, '每下幾秒：正面數的也算（2.4、2.4、1.6、2）');
    assert.ok(validSession(s));
    assert.deepEqual([frontCount(s), judgedCount(s)], [2, 2]);
    const lines = describe(s);
    assert.equal(lines[0], '深蹲 4 下：到位 1、再低一點 0、太淺 1；只數次數的 2 下');
    assert.match(lines[1], /^膝蓋最低 80°、平均 100°，每下約 2\.1 秒/);
    // 沒有正面數的：格式和以前一樣（沒有 front 這一欄）
    assert.equal('front' in summarize('squat', [rep(80, 'good')], 0, 1000), false);
});

test('正面也數：全部是正面數的沒有最低、平均的角度，寫「看不到姿勢」', () => {
    const s = summarize('lunge', [frontRep(), frontRep()], 0, 30000);
    assert.deepEqual([s.count, s.front, s.good, s.close, s.shallow, s.clean, 'best' in s, 'average' in s], [2, 2, 0, 0, 0, 0, false, false]);
    assert.ok(validSession(s));
    const lines = describe(s);
    assert.equal(lines[0], '弓箭步 2 下：只數次數的 2 下');
    assert.match(lines[1], /^每下約 1\.6 秒/);
    assert.ok(lines.includes('看不到姿勢，沒有判斷錯誤'));
    const mixed = describe(summarize('squat', [rep(80, 'good'), frontRep()], 0, 1000));
    assert.ok(mixed.includes('看得到姿勢的每一下都沒有偵測到錯誤'));
});

test('正面也數：和上次比，到位比例、沒有錯誤的比例只算側面數的；有一次全部是正面數的就不比', () => {
    const many = (n, make) => Array.from({ length: n }, make);
    const now = summarize('squat', [...many(10, () => rep(80, 'good')), frontRep(), frontRep()], 86400000, 86401000);   // 隔天做的
    const before = summarize('squat', [...many(5, () => rep(80, 'good')), ...many(5, () => rep(120, 'shallow', ['lean']))], 0, 1000);
    const lines = compare(now, before);
    assert.ok(lines.includes('到位比例 100%，比上次進步 50%'), lines.join('｜'));
    assert.ok(lines.includes('沒有錯誤的比例 100%（上次 50%）'), lines.join('｜'));
    const allFront = summarize('squat', many(10, frontRep), 86400000, 86401000);
    const only = compare(allFront, before);
    assert.deepEqual(only, ['次數和上次一樣']);
});

test('深蹲到位的標準 12/23 變嚴：和以前的紀錄不直接比到位比例；兩次都是新的、別的動作照樣比', () => {
    const day = (d, w = 'squat', depth = 'good') => summarize(w, Array.from({ length: 10 }, (_, i) => rep(80, i % 2 ? depth : 'good')), new Date(2026, 11, d, 20).getTime(), 0);
    const over = compare(day(25, 'squat', 'close'), day(20));
    assert.ok(over.includes('到位比例 50%（12/24 起要蹲到大腿平行才算，比較嚴，先不和上次比）'), over.join('｜'));
    assert.ok(compare(day(26, 'squat', 'close'), day(25)).includes('到位比例 50%，比上次少 50%'));
    assert.ok(compare(day(20, 'squat', 'close'), day(19)).includes('到位比例 50%，比上次少 50%'));
    assert.ok(compare(day(25, 'lunge', 'close'), day(20, 'lunge')).includes('到位比例 50%，比上次少 50%'), '弓箭步的標準沒有變');
});

test('正面也數：紀錄被改過的擋掉（正面數的下數、加起來不等於次數、全部正面卻有角度、有側面卻沒有角度）', () => {
    const ok = summarize('squat', [rep(80, 'good'), frontRep()], 0, 1000);
    const all = summarize('squat', [frontRep(), frontRep()], 0, 1000);
    assert.ok(validSession(ok) && validSession(all));
    for (const [why, bad] of Object.entries({
        '正面 0 下': { ...ok, front: 0 },
        '正面比次數多': { ...ok, front: 3 },
        '正面是小數': { ...ok, front: 0.5 },
        '正面是文字': { ...ok, front: '1' },
        '加起來不等於次數': { ...ok, good: 0 },
        '沒有錯誤的比有判斷的多': { ...ok, clean: 2 },
        '全部正面卻有角度': { ...all, best: 80, average: 90 },
        '有側面卻沒有角度': Object.fromEntries(Object.entries(ok).filter(([k]) => k !== 'best'))
    })) assert.equal(validSession(bad), false, why);
});

test('棒式：次數、最久、總共（秒數無條件捨去，和鏡頭畫面、每一次的提示一樣）', () => {
    const s = summarize('plank', [{ seconds: 32.4, errors: ['sag'] }, { seconds: 45.6, errors: [] }], 0, 60000);
    // 45.6 秒：鏡頭畫面和提示都寫「0:45」（formatSeconds 捨去），總結也要是 0:45，不能變成 0:46
    assert.deepEqual([s.count, s.best, s.total], [2, 45, 77]);
    assert.equal(describe(s)[0], '棒式 2 次，最久 0:45，總共 1:17');
    assert.equal(formatSeconds(45.6), '0:45');
});

test('沒有做任何一下、自由模式：不記', () => {
    assert.equal(summarize('squat', [], 0, 1000), null);
    assert.equal(summarize('free', [rep(80, 'good')], 0, 1000), null);
});

test('和上一次比較；紀錄只比同一個動作、最多 300 次', () => {
    clearHistory();
    const a = summarize('squat', [rep(85, 'good'), rep(100, 'close')], 0, 1);
    assert.equal(saveSession(a), null, '第一次沒有上一次');
    saveSession(summarize('pushup', [rep(90, 'good')], 0, 1));
    const b = summarize('squat', [rep(85, 'good'), rep(88, 'good', ['lean']), rep(90, 'good')], 86400000, 86400001);   // 隔天做的
    const prev = saveSession(b);
    assert.equal(prev.count, 2, '上一次深蹲（不是伏地挺身）');
    // 只做 2、3 下，差一下就差五成：不說進步（12/24，js/analysis/progress.js）
    assert.deepEqual(compare(b, prev), ['比上次多 1 下', '到位比例 100%（上次 50%，差距還在誤差裡）', '沒有錯誤的比例 67%（上次 100%）']);
    for (let i = 0; i < HISTORY_MAX + 10; i++) saveSession(a);
    assert.equal(loadHistory().length, HISTORY_MAX);
    // 課表四個動作做 3 輪，一天 12 次：至少留得住三個禮拜，「比上次測驗多 2 下」才有得比（12/24）
    assert.ok(HISTORY_MAX >= 12 * 21);
    // 雲端記得住的代號要比這個多，不然舊的會一直重傳
    const ids = new Set(Array.from({ length: HISTORY_MAX }, (_, i) => 'squat-' + i));
    saveSynced('me', ids);
    assert.equal(loadSynced('me').size, HISTORY_MAX);
    const p1 = summarize('plank', [{ seconds: 30, errors: [] }], 0, 1), p2 = summarize('plank', [{ seconds: 42, errors: [] }], 86400000, 86400001);
    assert.deepEqual(compare(p2, p1), ['最久撐了 0:42，比上次多 12 秒']);
    // 幾分鐘前剛做完的叫「上一組」（12/24，js/analysis/set-number.js）
    assert.deepEqual(compare({ ...p2, date: 120000 }, p1), ['最久撐了 0:42，比上一組多 12 秒']);
});

test('AI 全自動做了哪幾段（autoList）：6 段以內照順序接起來；超過 6 段每種加起來（11/8 保養：30 分鐘換 51 次動作時那一句 574 個字）', () => {
    const sq = { workout: 'squat', count: 12, best: 85 }, pu = { workout: 'pushup', count: 8, best: 80 }, lu = { workout: 'lunge', count: 8, best: 95 };
    const pl = { workout: 'plank', count: 2, best: 26.4 };
    assert.equal(shortLine(sq), '深蹲 12 下');
    assert.equal(shortLine(pl), '棒式 2 次（最久 0:26）');
    assert.equal(autoList([sq, pu]), '深蹲 12 下 → 伏地挺身 8 下');
    // 重播分析：每一段後面加 AI 評分平均
    assert.equal(autoList([sq, pl], i => '（第 ' + (i + 1) + ' 段）'), '深蹲 12 下（第 1 段） → 棒式 2 次（最久 0:26）（第 2 段）');
    const six = [sq, pu, lu, sq, pu, lu];
    assert.equal(six.length, AUTO_LIST_MAX);
    assert.equal(autoList(six).split(' → ').length, 6);
    // 超過 6 段：照第一次出現的順序，每種幾段、共幾下（棒式共幾次、最久的那一次）；不加 note
    const loops = Array.from({ length: 17 }, () => [sq, pu, lu]).flat();
    const long = autoList(loops, () => '（不加）');
    assert.equal(long, '深蹲 17 段共 204 下、伏地挺身 17 段共 136 下、弓箭步 17 段共 136 下');
    assert.ok(long.length < 60, long.length);
    assert.equal(autoList([...six, pl, { workout: 'plank', count: 1, best: 40.9 }]), '深蹲 2 段共 24 下、伏地挺身 2 段共 16 下、弓箭步 2 段共 16 下、棒式 2 段共 3 次（最久 0:40）');
});
