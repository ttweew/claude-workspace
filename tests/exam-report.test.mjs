// 實測報表的兩張新卡片（12/24）：「提示有沒有用」的結論和機會怎麼算、「手機怎麼擺」和論文的表；檔案是模擬的人錄的（tests/exam-sets.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import { examSet } from './exam-sets.mjs';
import { syntheticSet } from './synthetic-sets.mjs';
import { analyzeOne } from '../js/data/report-core.js';
import { setResult, markRedos, sortReport, summarizeReport, ruleTables, reportCsv, verdictText } from '../js/data/test-report.js';
import { leastChance, luckChance, missedText, shareText, shortOf, trialCsv, trialPeople, trialSummary, trialVerdict, turnedText } from '../js/data/trial-report.js';
import { PAPER, placeCell, placeLine, placeTables } from '../js/data/place-report.js';
import { tiredOf, tiredSummary, tiredText } from '../js/data/tired-report.js';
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
    assert.deepEqual(say(four), { head: '有提示的人多進步 50 個百分點，但是人還太少', why: '假如提示其實沒有用，隨便分組也有 16.7% 的機會差這麼多。兩邊至少各 3 個人，各 6 個人比較保險' });
    const eight = [...four, ...person('E', true, 4, 7, 7), ...person('F', false, 5, 5, 5), ...person('G', false, 4, 5, 5), ...person('H', true, 5, 9, 9)];
    assert.match(say(eight).head, /^提示有用：有提示的人多進步 [\d.]+ 個百分點$/);
    assert.equal(say(eight).why, '不太可能是運氣：假如提示其實沒有用，隨便分組也只有 1.4% 的機會差這麼多');
    // 沒有用也要說：反過來的不會寫成有用
    assert.deepEqual(say([...person('A', true, 8, 8, 7), ...person('B', false, 5, 5, 8)]), { head: '這一批看不出提示有用', why: '有提示的人反而少進步 40 個百分點' });
    assert.equal(say([...person('A', true, 5, 8, 6), ...person('B', false, 5, 5, 6)]).why, '有提示、沒提示的人進步得一樣多');
    const mixed = [...person('A', true, 4, 8, 6), ...person('B', false, 5, 5, 7), ...person('C', false, 6, 5, 5), ...person('D', true, 3, 8, 4), ...person('E', true, 4, 7, 4), ...person('F', false, 5, 5, 5)];
    assert.match(say(mixed).head, /，但是還可能是運氣$/);
});

test('一個人的三組：看得清楚的不到 5 下、少錄一組的不算進來，說得出原因', () => {
    const rows = [...person('A', true, 4, 8, 8), ...person('B', false, 5, 5, 4), fake('C', 1, 5), fake('C', 3, 6), { ...fake('D', 1, 2), marks: 'ggcfffffff' }, fake('D', 2, 8, { coach: true }), fake('D', 3, 8)];
    const s = trialSummary(rows);
    assert.deepEqual(s.left, [{ subject: 'C', why: '少了第 2 組' }, { subject: 'D', why: '第 1 組看得清楚的不到 5 下' }]);
    const [yes, no] = s.groups;
    assert.deepEqual([yes.most, no.most], [1, 0], '第 3 組做對的比做錯的多：8 比 2 算、4 比 6 不算');
    assert.ok(Math.abs(yes.change - 0.4) < 1e-9 && Math.abs(no.change + 0.1) < 1e-9);
    // 只數次數的（面對手機）不算進比例
    const front = { ...fake('E', 1, 4), marks: 'ggggccffff' };
    assert.equal(trialPeople([front])[0].sets[0].share, 4 / 6);
    // 重錄的不算
    assert.equal(trialPeople([{ ...fake('F', 1, 9), redo: true }]).length, 0);
});

// 12/27：主要的尺改成「大腿平均還差幾度才和地面平行」（docs/january-plan.md）。short：三組各差幾度
const deep = (subject, coach, shorts, rights = [0, 0, 0]) => person(subject, coach, ...rights).map((r, i) => ({ ...r, short: shorts[i] }));

test('大腿平均還差幾度：比平行低的算 0；太淺沒算的補到 10 下，從蹲得最低的開始補；面對手機的不算，不到 5 下算不出來', () => {
    const at = (...levels) => levels.map(level => ({ level })), ten = Array(10).fill(20);
    assert.equal(shortOf(at(...ten), [], 10), 20);
    assert.equal(shortOf(at(10, 10, 10, -10, -10), [], 5), 6, '低過頭的不會抵掉別下');
    assert.equal(shortOf(at(10, 10, 10, 10, 10), at(40, 50, 60, 70, 80), 10), 35, '網站沒算的 5 下也要算進去');
    assert.equal(shortOf(at(...ten), at(60, 60), 10), 20, '10 下都數到了：走過來彎一下膝蓋不算');
    assert.equal(shortOf(at(...Array(8).fill(20)), at(75, 40, 30), 10), 23, '少 2 下：補蹲得最低的 30°、40°，不是 75°');
    assert.equal(shortOf([...at(10, 10, 10, 10), { level: 10, front: true }, { front: true }], [], 10), null);
    assert.equal(shortOf([], [], 10), null);
});

test('結論主要看度數：做對的比例看不出來的進步，度數看得出來；比例寫在下面當第二把尺', () => {
    // 有提示的低了 8～12°，但是都還差 5° 以上：做對的一樣是 0 下
    const rows = [...deep('A', true, [30, 15, 20]), ...deep('B', false, [28, 28, 27]), ...deep('C', false, [22, 22, 23]), ...deep('D', true, [25, 12, 13]), ...deep('E', true, [24, 10, 15.5]), ...deep('F', false, [30, 29, 29])];
    const s = trialSummary(rows), v = trialVerdict(s, percentText);
    assert.deepEqual(s.groups.map(g => g.shorts.map(x => Math.round(x * 10) / 10)), [[26.3, 12.3, 16.2], [26.7, 26.3, 26.3]]);
    assert.deepEqual(s.groups.map(g => [g.deeper, g.measured]), [[3, 3], [0, 3]], '低 5° 以上才算蹲得更低');
    assert.equal(v.head, '提示有用：有提示的人多蹲低 9.8°');
    assert.equal(v.why, '不太可能是運氣：假如提示其實沒有用，隨便分組也只有 5% 的機會差這麼多');
    assert.equal(shareText(s, percentText), '做對的比例（那篇研究用這個，我們當第二把尺）：有提示、沒提示的人進步得一樣多');
    // 反過來、一樣多、可能是運氣
    const say = list => trialVerdict(trialSummary(list), percentText);
    assert.deepEqual(say([...deep('A', true, [20, 5, 22]), ...deep('B', false, [20, 20, 18])]), { head: '這一批看不出提示有用', why: '有提示的人反而少蹲低 4°' });
    assert.equal(say([...deep('A', true, [20, 5, 18]), ...deep('B', false, [20, 20, 18.04])]).why, '有提示、沒提示的人低得一樣多', '寫出來是 0° 的不要說誰比較多');
    assert.match(say([...deep('A', true, [20, 5, 10]), ...deep('B', false, [20, 20, 18])]).head, /^有提示的人多蹲低 8°，但是人還太少$/);
    // 做對的比例反而看得出來時，結論還是看度數，另一把照寫
    const lean = trialSummary([...deep('A', true, [0, 0, 0], [2, 9, 9]), ...deep('B', false, [0, 0, 0], [3, 3, 3])]);
    assert.equal(trialVerdict(lean, percentText).why, '有提示、沒提示的人低得一樣多');
    assert.match(shareText(lean, percentText), /有提示的人多進步 70 個百分點，靠運氣也有 50% 的機會差這麼多$/);
    // 一個人算不出度數：只算進做對的比例；全部都沒有度數（專家的評分檔）看比例
    const part = trialSummary([...rows, ...person('G', false, 5, 5, 5)]);
    assert.deepEqual([part.groups[1].measured, part.groups[1].people.length, part.low.gap === s.low.gap], [3, 4, true]);
    assert.equal(trialSummary(person('A', true, 4, 8, 8)).low, null);
    assert.equal(shareText(trialSummary(person('A', true, 4, 8, 8)), percentText), '');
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
    assert.match(csv[1], /^A,有提示,1,不提示,10,10,0,4,0\.4,\d+,6,0,6,0,(1|0\.9\d*),[01](\.\d)?$/);
    assert.match(csv[2], /^A,有提示,2,有提示,10,/);
    // 不混進本來的報表：抓到、誤報、四個指標都沒有這些組
    const basic = await read([syntheticSet('Z', 'squat', 'good')]);
    const all = [...rows, ...basic];
    assert.deepEqual(summarizeReport(all), summarizeReport(basic));
    assert.deepEqual(ruleTables(all), ruleTables(basic));
    assert.ok(reportCsv(all).includes('第 2 組（有提示）'));
});

test('沒數到的也算（12/27）：新手第 1 組 5 下太淺，網站沒數到，是 5／10，不是 5／5；常常看不到腿的那一組不算', async () => {
    const rows = await read([examSet('A', 'try1', { low: 5, minute: 1 }), examSet('A', 'try2', { coach: true, minute: 2 }), examSet('A', 'try3', { minute: 3 })]);
    assert.deepEqual(rows.map(r => [r.counted, r.marks]), [[5, 'ggggg'], [10, 'gggggggggg'], [10, 'gggggggggg']]);
    assert.ok(rows[0].seen > 0.95, '從頭到尾都看得到腿：' + rows[0].seen);
    // 沒算的那 5 下知道在第幾秒（js/analysis/reps.js 的 tried）：每 2.7 秒一下，專家按的才對得起來
    const at = rows[0].reps.map(x => x.end), gaps = at.slice(1).map((t, i) => t - at[i]);
    assert.deepEqual(rows[0].reps.map(x => x.mark), [null, null, null, null, null, 'g', 'g', 'g', 'g', 'g']);
    assert.ok(gaps.every(g => Math.abs(g - 2.7) < 0.5), gaps.map(g => g.toFixed(1)).join(' '));
    assert.ok(rows.slice(1).every(r => r.reps.length === 10), '都數到的組沒有多出來的');
    // 大腿平均還差幾度（12/27）：太淺的 5 下膝蓋只到 138°，另外 5 下到平行（量起來差 1° 左右）；平均差 20 幾度，後面兩組都到平行
    assert.ok(rows[0].short > 18 && rows[0].short < 32, '第 1 組平均還差 ' + rows[0].short);
    assert.ok(rows.slice(1).every(r => r.short < 2), rows.map(r => r.short).join(' '));
    const [p] = trialPeople(rows);
    assert.deepEqual(p.sets.map(s => [s.right, s.total, s.share]), [[5, 10, 0.5], [10, 10, 1], [10, 10, 1]]);
    assert.equal(p.change, 0.5, '以前是 0：第 1 組就滿分，看不出進步');
    assert.equal(p.lower, rows[0].short - rows[2].short);
    assert.equal(verdictText(rows[0]), '做對 5、沒數到 5');
    assert.match(trialCsv(rows).split('\r\n')[1], /^A,有提示,1,不提示,5,5,5,5,0\.5,/);
    assert.equal(missedText(trialSummary(rows)), '受測者 A 第 1 組 5 下');
    assert.equal(missedText(trialSummary(person('B', false, 5, 5, 6))), '');
    // 一下都沒數到、可是腿一直看得到：每一下都太淺，是 0／10
    const none = { ...fake('C', 1, 0, { of: 0 }), seen: 0.97 }, one = row => trialPeople([row])[0].sets[0];
    assert.deepEqual([one(none).share, one(none).total], [0, 10]);
    // 沒數到、腿也常常看不到：分不出是太淺還是沒拍到，整組不算，說得出原因。都數到了就不管
    const dark = { ...fake('C', 1, 4, { of: 6 }), seen: 0.6 };
    assert.equal(one(dark).share, null);
    assert.equal(one({ ...fake('C', 1, 4), seen: 0.6 }).share, 0.4);
    assert.deepEqual(trialSummary([dark, fake('C', 2, 5), fake('C', 3, 6)]).left, [{ subject: 'C', why: '第 1 組有 40% 的時間看不到側面的腿，只數到 6 下' }]);
    // 多數到一下（站起來走開）：照數到的算
    assert.equal(one(fake('C', 1, 8, { of: 11 })).total, 11);
});

test('第 1 組和第 3 組站的方向相反：照樣算，但是說出是誰（手機歪一點，差幾度就跟著變）', async () => {
    const rows = await read([examSet('A', 'try1', { knee: 84, minute: 1 }), examSet('A', 'try2', { coach: true, minute: 2 }), examSet('A', 'try3', { turn: true, minute: 3 }),
        examSet('B', 'try1', { turn: true, minute: 1 }), examSet('B', 'try2', { minute: 2 }), examSet('B', 'try3', { turn: true, minute: 3 })]);
    assert.deepEqual(rows.map(r => Math.abs(r.facing)), [1, 1, 1, 1, 1, 1]);
    const s = trialSummary(rows);
    assert.equal(turnedText(s), '受測者 A 第 1 組和第 3 組站的方向相反：手機左右歪 1°，低了幾度就會差 2°', 'B 第 2 組轉過來沒關係，不比第 2 組');
    assert.ok(s.groups[0].lower > 15 && Math.abs(s.groups[1].lower) < 2);
    assert.equal(turnedText(trialSummary([...deep('A', true, [30, 15, 20]), ...deep('B', false, [28, 28, 27])])), '', '看不出面向哪邊的不說');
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

test('做到累（12/27）：做到做不動的說得出累；還不累的 10 下不亂說；重錄的只算最後一次；不到 6 下說比不出來', async () => {
    const rows = await read([examSet('A', 'tired', { workout: 'pushup', reps: 12, fade: 5, minute: 1 }), examSet('A', 'good', { workout: 'pushup', minute: 2 }), examSet('B', 'tired', { reps: 12, minute: 3 }),
        examSet('B', 'good', { minute: 4 }), examSet('C', 'tired', { workout: 'pushup', reps: 9, minute: 5 }), examSet('C', 'tired', { workout: 'pushup', reps: 4, minute: 6 })]);
    const s = tiredSummary(rows), t = tiredText(s);
    assert.deepEqual([s.sets, s.judged, s.caught, s.fresh, s.wrong].map(l => l.map(r => r.subject).join('')), ['ABC', 'AB', 'A', 'AB', '']);
    assert.equal(t.head, '做到做不動的 2 組，說得出累的 1 組');
    assert.equal(t.lines[0], '做到做不動，說得出累：1／2 組（50%）');
    assert.equal(t.lines[1], '還不累（「做對」的 10 下），卻說累：0／2 組（0%）');
    assert.match(t.lines[2], /^受測者 A 伏地挺身 12 下：變慢 \d+%、越隔越久（/);
    assert.match(t.lines[3], /^受測者 B 深蹲 12 下：看不出來（每下 [\d.]+ → [\d.]+ 秒）$/);
    assert.equal(t.lines[4], '受測者 C 伏地挺身 4 下：不到 6 下，比不出來');
    // 報表的一列：沒有應該幾下，不寫次數對不對；抓到、誤報、四個指標都不算
    const tired = rows.filter(r => r.exam === 'tired');
    assert.deepEqual(tired.map(r => [r.subject, r.expected, r.countOk, r.caught, r.redo]), [['A', null, null, null, false], ['B', null, null, null, false], ['C', null, null, null, true], ['C', null, null, null, false]]);
    assert.match(verdictText(tired[0]), /^說得出累：變慢/);
    assert.equal(verdictText(tired[3]), '不到 6 下，比不出來');
    assert.equal(summarizeReport(rows).sets, 2, '只有「做對」那兩組');
    const line = reportCsv(rows).split('\r\n').find(l => l.includes('做到做不動')).split(',');
    assert.deepEqual([line[3], line[7], line[8]], ['', '', ''], '應做、次數對、抓到都空著');
    // 沒有這種考法、還沒有不累的可以比、做到累的都抓到
    assert.equal(tiredText(tiredSummary(rows.filter(r => !r.exam))), null);
    const only = tiredText(tiredSummary(rows.filter(r => r.subject === 'A' && r.exam)));
    assert.equal(only.head, '做到做不動的，每一組都說得出累');
    assert.match(only.lines[1], /^還沒有「做對」的組可以比/);
    assert.equal(tiredText(tiredSummary([tired[3]])).head, '還看不出來：每一組都不到 6 下');
    assert.equal(tiredOf('plank', [{ seconds: 30, errors: [] }]), null);
});
