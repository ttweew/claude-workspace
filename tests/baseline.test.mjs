// 對照、拿掉一步、95% 範圍（12/27，docs/baseline.md）：tools/baseline.mjs、ablation.mjs、totals.mjs、span.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { angleSeries, best, countBy, gap, PAPER, reportText as baselineText, scored } from '../tools/baseline.mjs';
import { STEPS, applyEdit, reportText as ablationText } from '../tools/ablation.mjs';
import { parsePaths, reportText as totalsText, summary } from '../tools/totals.mjs';
import { gapSpan, spanOf, spanText, sum } from '../tools/span.mjs';
import { realLines } from '../tools/train.mjs';

const series = (values, step = 0.1) => values.map((v, i) => ({ t: Math.round(i * step * 10) / 10, left: v, right: v, mean: v, sure: v !== 99 }));
const way = { side: 'mean', ...PAPER };

test('別人的規則：到底（130° 以下）再站直（150° 以上）算一下；在門檻附近抖不會多算；記得最彎的是哪一刻', () => {
    assert.deepEqual(countBy(series([170, 140, 120, 100, 120, 140, 170]), way), [{ bottom: 0.3, end: 0.6 }]);
    assert.equal(countBy(series([170, 129, 131, 128, 149, 129, 151, 149, 151]), way).length, 1, '沒過 150° 就還在同一下');
    assert.equal(countBy(series([170, 100, 140, 100, 140]), way).length, 0, '沒站直不算');
    assert.equal(countBy(series([100, 170, 100, 170]), way).length, 2, '一開始就蹲著也照算（論文就是這樣寫）');
    assert.equal(countBy(series([170, 99, 170]), way).length, 1);
    assert.equal(countBy(series([170, 99, 170]), { ...way, hold: true }).length, 0, '看不清楚的格子先不動');
});

test('角度照畫面的像素算：同一個姿勢，寬的、高的畫面量到的一樣', () => {
    const at = (w, h) => {
        const raw = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 1 })), put = (i, x, y) => { raw[i] = { x: x / w, y: y / h, visibility: i === 26 ? 0.5 : 1 }; };
        for (const [hip, knee, ankle] of [[23, 25, 27], [24, 26, 28]]) { put(hip, 100, 200); put(knee, 200, 200); put(ankle, 200, 300); }
        return angleSeries({ meta: { videoWidth: w, videoHeight: h }, frames: [{ t: 500, raw: null }, { t: 600, raw }] }, 'squat');
    };
    for (const [w, h] of [[640, 480], [1080, 1920]]) {
        const [f, ...rest] = at(w, h);
        assert.equal(rest.length, 0, '沒偵測到人的格子不放');
        assert.deepEqual([f.t, Math.round(f.left), Math.round(f.right), Math.round(f.mean), f.sure], [0.1, 90, 90, 90, false]);
    }
});

const sets = [[1, 1], [2, 1], [3, 2], [4, 1]].map(([person, n]) => ({
    line: '深蹲，考題', workout: 'squat', person, series: series([170, ...Array(n).fill([120, 170]).flat()]), ours: Array(n).fill({ bottom: 1 }),
    score: reps => ({ ok: reps.length === n ? 1 : 0, all: 1, extra: 0 })
}));
test('挑對它最有利的：六種寫法、調門檻都挑平均最高的；印出來三種並排', () => {
    assert.deepEqual(scored(sets, s => countBy(s.series, way)).map(r => r.ok), [1, 1, 1, 1]);
    assert.equal(best(sets, [{ side: 'mean', low: 90, high: 160 }, way]), way, '90° 一下都數不到，挑另一種');
    const text = baselineText(sets.map((s, i) => (i ? s : { ...s, ours: [] })));
    assert.match(text, /\| 深蹲，考題 \| 4／4（100%） \| 4／4（100%） \| 3／4（75%） \| −25（/);
    // 休息：數到幾下就是亂數幾下，不影響挑哪一種寫法
    const rests = sets.map(s => ({ ...s, line: '選深蹲，在休息', ours: [], score: reps => ({ ok: reps.length ? 0 : 1, all: 1, extra: reps.length }) }));
    assert.match(baselineText(sets, rests), /\| 選深蹲，在休息（4 段），亂數幾下 \| 5 \| 5 \| 0 \|  \|/);
});

test('差幾個百分點：同一個人的兩種成績一起抽；沒有差就是 0', () => {
    const a = [1, 2, 3, 4].map(person => ({ person, ok: 0, all: 1 })), b = a.map(r => ({ ...r, ok: 1 }));
    assert.equal(gap(a, b), '＋100（＋100～＋100）');
    assert.equal(gap(b, a), '−100（−100～−100）');
    assert.equal(gap(a, a), '0（0～0）');
});

test('95% 範圍：照人重抽，同一個人的好幾下綁在一起；全部都對的寫「至少約」；每次算都一樣', () => {
    const reps = (person, ok, all, source = 'A') => Array.from({ length: all }, (_, i) => ({ source, person, ok: i < ok ? 1 : 0, all: 1 }));
    const rows = [...reps(1, 10, 10), ...reps(2, 10, 10), ...reps(3, 0, 10), ...reps(4, 10, 10)];
    assert.deepEqual(sum(rows), { ok: 30, all: 40 });
    const byPerson = spanOf(rows), byRep = spanOf(rows.map((r, i) => ({ ...r, person: i })));
    assert.ok(byPerson.hi - byPerson.lo > 2 * (byRep.hi - byRep.lo), '一個人全錯：照人抽的範圍寬得多');
    assert.deepEqual(spanOf(rows), byPerson);
    assert.deepEqual(spanOf(reps(1, 60, 60)), { lo: 0.95, hi: 1, least: true });
    assert.equal(spanText(spanOf(reps(1, 60, 60))), '至少約 95%');
    assert.equal(spanOf([]), null);
    assert.equal(spanText(null), '—');
    // 兩份資料各自抽：A 只有一個人、全對，B 只有一個人、全錯，怎麼抽都是一半
    assert.deepEqual(spanOf([...reps(1, 10, 10, 'A'), ...reps(1, 0, 10, 'B')]), { lo: 0.5, hi: 0.5, least: false });
});

test('總表：同一個名字在不同的合計分開算；路徑少給就說', () => {
    const rows = [['one', 1], ['one', 1], ['good', 0], ['good', 1]].map(([total, ok], i) => ({ total, line: '深蹲，EC3D', source: 'EC3D', person: 'E' + i, ok, all: 1 }));
    assert.deepEqual(summary(rows).map(t => [t.total, t.ok, t.all, t.people]), [['one', 2, 2, 2], ['good', 1, 2, 2]]);
    assert.match(totalsText(rows), /\| \*\*做對的，沒被說做錯\*\* \| 1／2 \| 50% \| 0%～100% \| 2 \|/);
    const args = ['--mmfit', 'a', 'b', 'c', '--ec3d', 'x', '--json'];
    assert.deepEqual(parsePaths(args), { ec3d: ['x'], mmfit: ['a', 'b', 'c'] });
    assert.deepEqual(args, ['--json'], '用掉的拿走，剩下的留著檢查');
    assert.throws(() => parsePaths(['--mmfit', 'a', '--ec3d', 'x']), /--mmfit 後面要接 3 個路徑/);
});

test('拿掉一步：每一步要換的那一行，網站現在的程式裡剛好有一次（改寫了就要一起改）', async () => {
    assert.equal(new Set(STEPS.map(s => s.id)).size, STEPS.length);
    for (const step of STEPS) for (const edit of [...step.edits, ...(step.when ? step.when.ways.flatMap(([, edits]) => edits) : [])]) {
        const now = await readFile(new URL('../' + edit[0], import.meta.url), 'utf8'), after = applyEdit(now, edit);
        assert.notEqual(after, now, step.name);
        assert.ok(after.includes(edit[2]), step.name);
    }
    assert.throws(() => applyEdit('a a', ['x.js', 'a', 'b']), /找到 2 次/);
    assert.throws(() => applyEdit('c', ['x.js', 'a', 'b']), /找到 0 次/);
});

test('拿掉一步的報告：差幾個百分點、差 2 個百分點以上的才列出來', () => {
    const rows = (a, b) => [{ total: 'set', line: '深蹲，MM-Fit', person: 1, ok: a, all: 50 }, { total: 'good', line: '深蹲，EC3D', person: 1, ok: b, all: 100 }];
    const text = ablationText(rows(50, 90), [{ step: STEPS[0], rows: rows(40, 89) }]);
    assert.match(text, /\| 骨架不平滑 \| 40／50（80%） −20 \| 89／100（89%） −1 \|/);
    assert.match(text, /- \*\*骨架不平滑\*\*：深蹲，MM-Fit 50／50（100%） → 40／50（80%）\n$/);
    // 有 when 的：在那個情況下，有、沒有這一步並排；一樣的不列
    const own = STEPS.find(s => s.when), good = n => [{ total: 'good', line: '深蹲，Mendeley', person: 1, ok: n, all: 100 }, { total: 'good', line: '伏地挺身，Mendeley', person: 1, ok: 99, all: 100 }];
    const more = ablationText(rows(50, 90), [{ step: own, rows: rows(50, 90), when: [{ name: '手機歪 8°', rows: [good(88), good(60)] }] }]);
    assert.match(more, /## 有沒有「照每個人站直的樣子校正」，在需要它的情況下\n\n\| \| 有 \| 沒有 \|\n.*\n\| 手機歪 8°：深蹲，Mendeley，做對的，沒被說做錯 \| 88／100（88%） \| 60／100（60%） −28 \|\n$/);
});

test('手機歪的骨架：轉 8° 再轉回來是原來的樣子（只差縮小），距離的比例不變', async () => {
    const [, , to] = STEPS.find(s => s.when).when.ways[2][1][1], body = to.split('\n').slice(1).join('\n');
    const turn = new Function('given', 'width', 'height', body + '\nreturn raw;'), px = (p, w, h) => [p.x * w, p.y * h], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const points = [{ x: 0.5, y: 0.2, visibility: 1 }, { x: 0.5, y: 0.9, visibility: 1 }, { x: 0.3, y: 0.5, visibility: 0.4 }], out = turn(points, 1080, 1920), was = points.map(p => px(p, 1080, 1920)), now = out.map(p => px(p, 1080, 1920));
    for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) assert.ok(Math.abs(dist(now[i], now[j]) / dist(was[i], was[j]) - 0.85) < 1e-9);
    assert.equal(Math.round(Math.atan2(now[0][0] - now[1][0], now[1][1] - now[0][1]) * 180 / Math.PI), 8, '站直的人往畫面右邊歪 8°');
    assert.equal(out[2].visibility, 0.4);
    assert.equal(turn(null, 1080, 1920), null);
});

test('AI 只看真人的成績：火柴人（A～H）不算', () => {
    const fold = (subject, kind) => ({ subject, problems: [], results: [{ workout: 'squat', forest: { kind, n: 10 }, rules: { kind: 5, n: 10 } }] });
    assert.deepEqual(realLines([fold('A', 10)]), []);
    const lines = realLines([fold('A', 10), fold('s001', 8), fold('s002', 6)]);
    assert.equal(lines.length, 2);
    assert.match(lines[1], /深蹲（2 段）：AI 14／20.*60%～80%.*規則 10／20/);
});

test('兩邊的人差多少的 95% 範圍：各自重抽，每次都一樣；有一邊不到兩個人就說不出來', () => {
    const a = [0.3, 0.4, 0.5, 0.4], b = [0, 0.1, 0, 0.1], [lo, hi] = gapSpan(a, b);
    assert.deepEqual(gapSpan(a, b), [lo, hi]);
    assert.ok(lo > 0.2 && lo < 0.35 && hi > 0.35 && hi < 0.5, lo + '～' + hi);
    // 每個人都一樣：沒有誤差；反過來比就是負的
    assert.deepEqual(gapSpan([0.2, 0.2], [0.1, 0.1]).map(x => Math.round(x * 100)), [10, 10]);
    assert.deepEqual(gapSpan([0.1, 0.1], [0.2, 0.2]).map(x => Math.round(x * 100)), [-10, -10]);
    assert.equal(gapSpan([1], [0, 0]), null);
    assert.equal(gapSpan([1, 1], []), null);
});
