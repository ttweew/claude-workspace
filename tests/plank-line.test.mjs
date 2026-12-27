// 棒式的門檻能不能再靠近專業的標準（12/28，tools/plank-line.mjs）：規則是錄影前寫好的，這裡一條一條核對，看到真的資料以後不能悄悄改
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN, lineOf, plankLine, plankLines, plankPeople } from '../tools/plank-line.mjs';
import { bendDegrees, SAG, PIKE } from '../js/analysis/form.js';

// 屁股偏幾公分（往下是正的）→ 資料表的一列：角度照 form.js 存
const row = (subject, condition, down) => ({ subject, workout: 'plank', condition, features: { sag: bendDegrees(down / PLAN.body), pike: bendDegrees(-down / PLAN.body), holdSway: 1 } });
// 一個人撐三次：做對的偏幾公分（往下是正的）、故意塌腰、故意屁股太高
const person = (subject, good, sag = 14, pike = 16) => [row(subject, 'good', good), row(subject, 'sag', sag), row(subject, 'pike', -pike)];
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.05, a + ' ≠ ' + b);

test('錄影前寫好的：肩到腳踝 130 公分、專業的標準 5 公分、多留 1 公分、至少 6 個人、最多 1 個人被說錯', () => {
    assert.deepEqual(PLAN, { body: 130, standard: 5, spare: 1, people: 6, wrong: 1 });
    near(SAG * PLAN.body, 9.1);
    near(PIKE * PLAN.body, 11.7);
});

test('門檻＝做對的人裡偏最多的那一個再加 1 公分；最嚴到 5 公分，不會比現在寬', () => {
    const line = goods => lineOf(plankPeople(goods.map((g, i) => row('P' + i, 'good', g))).map(p => p.good));
    near(line([1, 2, -3]).down, 5);       // 都很直：到專業的標準就停
    near(line([1, 2, -3]).up, 5);
    near(line([6, 2, -7.5]).down, 7);
    near(line([6, 2, -7.5]).up, 8.5);
    near(line([12, 0, -20]).down, 9.1);   // 有人偏得比門檻多：不放寬
    near(line([12, 0, -20]).up, 11.7);
});

test('一次留一個人考：偏最多的那個人，門檻是別人算的，會被說錯；1 個人可以，2 個人就不換', () => {
    const people = goods => goods.flatMap((g, i) => person('P' + i, g, 7, 8));
    // 6 個人都很直：7、8 公分的故意做錯，現在的門檻抓不到，收緊以後抓得到
    const good = plankLine(people([0, 1, 2, -1, -2, 1]));
    assert.deepEqual([good.now, good.tuned, good.change], [{ wrong: 0, caught: 0 }, { wrong: 0, caught: 12 }, true]);
    // P5 偏 6.5 公分：拿別人（最多 2 公分）的門檻 5 公分考他，被說錯；全部的人算的門檻是 7.5
    const one = plankLine(people([0, 1, 2, -1, -2, 6.5]));
    assert.deepEqual([one.tuned.wrong, one.change], [1, true]);
    near(one.line.down, 7.5);
    near(one.line.up, 5);
    // 往下、往上各有一個人偏得多：兩個人都被說錯
    const two = plankLine(people([0, 1, 2, -1, -6.5, 6.5]));
    assert.deepEqual([two.tuned.wrong, two.change], [2, false]);
});

test('人不夠、收不緊、少撐一次的：不換，說得出為什麼；沒有棒式就不印', () => {
    const say = rows => plankLines(rows).at(-1), crowd = goods => goods.flatMap((g, i) => person('P' + i, g));
    assert.equal(say(crowd([0, 1, 2, 0, 1])), '- 不換：三次都錄到的只有 5 個人，至少要 6 個');
    assert.equal(say([...crowd([0, 1, 2, 0, 1]), row('P9', 'good', 0), row('P9', 'sag', 12)]), '- 不換：三次都錄到的只有 5 個人，至少要 6 個');
    assert.equal(say(crowd([0, 1, 2, 0, 13, -14])), '- 不換：做對的人裡有人偏得比現在的門檻還多，收不緊');
    assert.match(say(crowd([0, 1, 2, -1, -6.5, 6.5])), /^- 不換：一次留一個人考，做對的有 2 人被說錯，最多只能 1 人$/);
    assert.equal(say(crowd([0, 1, 2, -1, -2, 1])), '- 換：往下 9.1 公分 → 5 公分，往上 11.7 公分 → 5 公分（專業的標準是 5 公分）');
    assert.deepEqual(plankLines([]), []);
    assert.deepEqual(plankLines([{ ...row('A', 'good', 1), workout: 'pushup' }, { ...row('A', 'constructor', 1) }]), []);
    assert.equal(plankLines(person('A', 0)).filter(l => l.includes('一次留一個人')).length, 0, '只有一個人不能留一個人考');
});

test('量不到身體的那一次不算；撐到一半放下來變兩次，看第一次；印出來沒有 NaN', () => {
    const blind = { ...row('A', 'good', 0), features: { sag: null, pike: null } };
    assert.deepEqual(plankPeople([blind]), []);
    const [p] = plankPeople([row('A', 'good', 2), row('A', 'good', 9)]);
    near(p.good.down, 2);
    near(p.good.up, 0);
    const text = plankLines([...person('A', -3), ...person('B', 2.5)]).join('\n');
    assert.match(text, /\| A \| 0 公分／3 公分 \| 14 公分 \| 16 公分 \|/);
    assert.match(text, /現在的門檻（往下 9\.1 公分、往上 11\.7 公分）：做對的 2 人有 0 人被說錯，故意做錯的抓到 4／4 次（100%）/);
    assert.doesNotMatch(text, /NaN|undefined|Infinity/);
});
