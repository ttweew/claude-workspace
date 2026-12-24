// 實測報表的兩張新卡片（12/24）：「提示有沒有用」的結論和機會怎麼算、「手機怎麼擺」和論文的表；檔案是模擬的人錄的（tests/exam-sets.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import { examSet } from './exam-sets.mjs';
import { syntheticSet } from './synthetic-sets.mjs';
import { analyzeOne } from '../js/data/report-core.js';
import { setResult, markRedos, sortReport, summarizeReport, ruleTables, reportCsv, verdictText } from '../js/data/test-report.js';
import { leastChance, luckChance, trialCsv, trialPeople, trialSummary, trialVerdict } from '../js/data/trial-report.js';
import { PAPER, placeCell, placeLine, placeTables } from '../js/data/place-report.js';
import { percentText } from '../js/data/metrics.js';
import { PLACE_ANGLES, PLACE_CM } from '../js/data/exams.js';

async function read(sets) {
    const rows = [];
    for (const s of sets) {
        const r = await analyzeOne(s.text);
        rows.push(setResult(r.info, r.items, r.kind, r.startedAt, s.name, r.model, r.more));
    }
    return sortReport(markRedos(rows));
}
// 不用錄製檔的一組：right 下做對、其他做錯
const fake = (subject, trial, right, { of = 10, coach = false, score = 70 } = {}) => ({
    exam: 'trial', subject, workout: 'squat', condition: 'try' + trial, trial, coach, counted: of, expected: 10, marks: 'g'.repeat(right) + 'c'.repeat(of - right), score, errorCounts: {}, redo: false
});
const person = (subject, coach, a, b, c) => [fake(subject, 1, a), fake(subject, 2, b, { coach }), fake(subject, 3, c)];

test('靠運氣的機會：每一種分法都算一遍', () => {
    // 4 個有提示的都比 4 個沒提示的進步多：70 種分法只有現在這一種差這麼多
    assert.equal(luckChance([0.5, 0.4, 0.6, 0.3], [0, 0.1, -0.1, 0.05]), 1 / 70);
    // 2 對 2：[3, 1] 對 [2, 0]，差 1；6 種分法裡差 1 以上的有 [3,2]（差 2）、[3,1]（差 1）
    assert.ok(Math.abs(luckChance([3, 1], [2, 0]) - 2 / 6) < 1e-12);
    assert.equal(luckChance([0.2, 0.2], [0.2, 0.2]), 1, '大家都一樣：怎麼分都一樣');
    assert.equal(luckChance([], [1]), null);
    assert.equal(luckChance([1], []), null);
    assert.deepEqual([leastChance(1, 2), leastChance(2, 4), leastChance(3, 6), leastChance(4, 8)], [1 / 2, 1 / 6, 1 / 20, 1 / 70]);
    // 人很多時改用抽的：每次打開都一樣，和全部算一遍差不多
    const many = Array.from({ length: 24 }, (_, i) => (i % 7) / 10), a = luckChance(many.slice(0, 12), many.slice(12));
    assert.equal(a, luckChance(many.slice(0, 12), many.slice(12)));
    assert.ok(a > 0 && a <= 1);
});

test('結論用白話說：先說看不看得出有用，再說是不是運氣、人夠不夠', () => {
    const say = rows => trialVerdict(trialSummary(rows), percentText);
    assert.equal(say([]).head, '還沒有人三組都錄完');
    assert.equal(say(person('A', true, 4, 8, 8)).head, '還看不出來：沒有對照的人');
    assert.equal(say(person('B', false, 4, 4, 5)).head, '還看不出來：沒有人有提示');
    const four = [...person('A', true, 4, 8, 9), ...person('B', false, 5, 5, 6), ...person('C', false, 6, 5, 5), ...person('D', true, 3, 8, 8)];
    assert.deepEqual(say(four), { head: '有提示的人多進步 50 個百分點，但是人還太少', why: '假如提示其實沒有用，隨便分組也有 16.7% 的機會差這麼多。兩邊各 3 個人以上才說得準' });
    const eight = [...four, ...person('E', true, 4, 7, 7), ...person('F', false, 5, 5, 5), ...person('G', false, 4, 5, 5), ...person('H', true, 5, 9, 9)];
    assert.match(say(eight).head, /^提示有用：有提示的人多進步 [\d.]+ 個百分點$/);
    assert.equal(say(eight).why, '不太可能是運氣：假如提示其實沒有用，隨便分組也只有 1.4% 的機會差這麼多');
    // 沒有用也要說：反過來的不會寫成有用
    assert.deepEqual(say([...person('A', true, 8, 8, 7), ...person('B', false, 5, 5, 8)]), { head: '這一批看不出提示有用', why: '有提示的人反而少進步 40 個百分點' });
    assert.equal(say([...person('A', true, 5, 8, 6), ...person('B', false, 5, 5, 6)]).why, '有提示、沒提示的人進步得一樣多');
    const mixed = [...person('A', true, 4, 8, 6), ...person('B', false, 5, 5, 7), ...person('C', false, 6, 5, 5), ...person('D', true, 3, 8, 4), ...person('E', true, 4, 7, 4), ...person('F', false, 5, 5, 5)];
    assert.match(say(mixed).head, /，但是還可能是運氣$/);
});

test('一個人的三組：看得清楚的不到 5 下、少錄一組的不算進來，說得出原因；變好的人數、前後差多少', () => {
    const rows = [...person('A', true, 4, 8, 8), ...person('B', false, 5, 5, 4), fake('C', 1, 5), fake('C', 3, 6), fake('D', 1, 2, { of: 3 }), fake('D', 2, 8, { coach: true }), fake('D', 3, 8)];
    const s = trialSummary(rows);
    assert.deepEqual(s.left, [{ subject: 'C', why: '少了第 2 組' }, { subject: 'D', why: '第 1 組看得清楚的不到 5 下' }]);
    const [yes, no] = s.groups;
    assert.deepEqual([yes.better, no.better], [1, 0]);
    assert.deepEqual([yes.most, no.most], [1, 0], '第 3 組做對的比做錯的多：8 比 2 算、4 比 6 不算');
    assert.ok(Math.abs(yes.change - 0.4) < 1e-9 && Math.abs(no.change + 0.1) < 1e-9 && Math.abs(no.again - 0.1) < 1e-9);
    // 只數次數的（面對手機）不算進比例
    const front = { ...fake('E', 1, 4), marks: 'ggggccffff' };
    assert.equal(trialPeople([front])[0].sets[0].share, 4 / 6);
    // 重錄的不算
    assert.equal(trialPeople([{ ...fake('F', 1, 9), redo: true }]).length, 0);
});

test('從錄製檔算到結論：做錯的那幾下抓得到、太淺的不算做對；CSV 一個人一組一列', async () => {
    const rows = await read([
        examSet('A', 'try1', { wrong: 6, minute: 1 }), examSet('A', 'try2', { wrong: 2, coach: true, minute: 2 }), examSet('A', 'try3', { shallow: 1, minute: 3 }),
        examSet('B', 'try1', { wrong: 5, minute: 1 }), examSet('B', 'try2', { wrong: 5, minute: 2 }), examSet('B', 'try3', { wrong: 4, minute: 3 })
    ]);
    assert.deepEqual(rows.map(r => r.marks), ['ccccccgggg', 'ccgggggggg', 'gggggggggc', 'cccccggggg', 'cccccggggg', 'ccccgggggg']);
    assert.equal(verdictText(rows[0]), '做對 4、再改一點 6（上身前傾 6）');
    const s = trialSummary(rows);
    assert.deepEqual(s.groups.map(g => g.shares), [[0.4, 0.8, 0.9], [0.5, 0.5, 0.6]]);
    assert.ok(s.groups[0].scores[2] > s.groups[0].scores[0]);
    const csv = trialCsv(rows).split('\r\n');
    assert.equal(csv.length, 8);
    assert.match(csv[1], /^A,有提示,1,不提示,10,10,4,0\.4,\d+,6,0,6,0$/);
    assert.match(csv[2], /^A,有提示,2,有提示,10,/);
    // 不混進本來的報表：抓到、誤報、四個指標都沒有這些組
    const basic = await read([syntheticSet('Z', 'squat', 'good')]);
    const all = [...rows, ...basic];
    assert.deepEqual(summarizeReport(all), summarizeReport(basic));
    assert.deepEqual(ruleTables(all), ruleTables(basic));
    assert.ok(reportCsv(all).includes('第 2 組（有提示）'));
});

test('論文的表照抄對了：12 格的平均和論文寫的平均對得起來', () => {
    for (const w of ['squat', 'pushup']) {
        const mean = key => Object.values(PAPER[w][key]).flat().reduce((a, b) => a + b, 0) / 12;
        // 論文的平均是每一次一起算（每格的次數差一點點），不是 12 格再平均，所以差一點
        assert.ok(Math.abs(mean('ok') - PAPER[w].mean.ok) < 2.5, w + ' ' + mean('ok'));
        assert.ok(Math.abs(mean('off') - PAPER[w].mean.off) < 0.1, w + ' ' + mean('off'));
        for (const key of ['ok', 'off']) for (const a of Object.keys(PLACE_ANGLES)) assert.equal(PAPER[w][key][a].length, PLACE_CM.length);
    }
});

test('手機怎麼擺：排成和論文一樣的表；好幾個人一起算；只錄了幾種就只和那幾種比', () => {
    const set = (subject, angle, cm, counted, workout = 'squat') => ({ exam: 'place', subject, workout, condition: angle + cm, angle, cm, counted, expected: 5, countOk: counted === 5, errorCounts: {}, redo: false });
    const rows = [set('A', 'side', 200, 5), set('B', 'side', 200, 4), set('A', 'front', 90, 0), { ...set('A', 'front', 90, 3), redo: true }];
    const [t] = placeTables(rows);
    assert.deepEqual([t.sets, t.kinds, t.ok, t.people], [3, 2, 1, ['A', 'B']]);
    assert.ok(Math.abs(t.off - 2) < 1e-9);
    assert.ok(Math.abs(t.paper.ok - (36.4 + 86.4) / 2) < 1e-9);
    const at = (angle, cm) => t.lines.find(l => l.angle === angle).cells.find(c => c.cm === cm);
    assert.deepEqual([placeCell(at('side', 200)), placeCell(at('front', 90)), placeCell(at('diag', 90))], ['1／2 對', '0 下', '—']);
    assert.equal(placeLine(t, percentText), '錄了 2 種擺法，3 組裡 1 組次數剛好（33.3%），平均差 2 下。論文同樣的擺法：61.4%，平均差 0.5 下');
    assert.deepEqual(placeTables([]), []);
    assert.equal(verdictText(rows[1]), '少 1 下');
    assert.equal(verdictText(set('A', 'side', 200, 6)), '多 1 下');
});

test('模擬的人：手機橫放地上、站 2 公尺和 3.6 公尺，三個方向都數得對', async () => {
    const sets = [];
    for (const angle of Object.keys(PLACE_ANGLES)) for (const cm of [200, 360]) sets.push(examSet('A', angle + cm, { minute: sets.length }));
    const rows = await read(sets);
    assert.deepEqual(rows.map(r => r.condition + ' ' + r.counted), ['side200 5', 'side360 5', 'diag200 5', 'diag360 5', 'front200 5', 'front360 5']);
});
