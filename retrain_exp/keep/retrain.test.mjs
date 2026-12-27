// 1 月真的做錯的人拿來考 AI、再教一次（12/28，tools/retrain.mjs）
//   最怕的是「先看過考題」：同一個人一邊教、一邊考，分數會很漂亮。這裡用自己排的小資料，一位一位核對誰有被教到
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { examine, januaryRows, main, PLAN, recheck, reportText, verdict, JAN_SOURCE } from '../tools/retrain.mjs';
import { SOURCES, WEIGHT, weigh } from '../tools/evaluate.mjs';
import { readRowsTable, rowsTable } from '../tools/real-mix.mjs';
import { trainModel } from '../js/analysis/forest.js';
import { voteOf } from '../js/analysis/ai-judge.js';
import { examSet } from './exam-sets.mjs';
import { syntheticSet } from './synthetic-sets.mjs';

// 自己排的深蹲：lean 大的是故意前傾，heel 大的是腳跟離地；at 是這個人的界線（每個人不一樣，沒看過他就會猜錯一些）
const rows = (subject, at, n = 6) => ['good', 'lean', 'heel'].flatMap(condition => Array.from({ length: n }, (_, i) => ({
    file: 'x', subject, workout: 'squat', condition, conditionName: '', n: i + 1, ruleErrors: condition === 'good' ? [] : [condition], synthetic: false,
    features: { min: 80 + i, seconds: 2, similarity: 85, sway: 1, stalls: 0, lean: condition === 'lean' ? at + 4 + i : at - 8 + i, heel: condition === 'heel' ? 14 + i : 2 + i }
})));
const BASE = [...rows('A', 50), ...rows('s001', 52), ...rows('s002', 48), ...rows('m01', 50)];

test('代號前面加 j：和訓練用的火柴人同名也分得開；「提示有沒有用」的組、評分檔、YOLO 錄的不拿來考', async () => {
    const yolo = JSON.parse(syntheticSet('B', 'squat', 'good').text);
    yolo.meta.model = 'yolo26n-pose';
    const got = await januaryRows([
        { name: 'a.json', text: syntheticSet('A', 'squat', 'lean').text }, examSet('A', 'try1'), { name: 'b.json', text: JSON.stringify(yolo) },
        { name: 'ratings_T1.json', text: JSON.stringify({ kind: 'expert-ratings' }) }, { name: 'line.txt', text: '問卷' }, { name: 'bad.json', text: '{' }
    ]);
    assert.deepEqual([...new Set(got.rows.map(r => r.subject + ' ' + r.workout + ' ' + r.condition + ' ' + r.file))], ['jA squat lean jan_A_squat_lean']);
    assert.equal(got.rows.length, 5);
    assert.ok(got.failed.some(f => f.name === 'bad.json'));
});

test('再教一次：考誰就不教誰；1 月的人一下當好幾下用，考試一下還是一下', () => {
    const jan = [...rows('jA', 60), ...rows('jB', 62), ...rows('jC', 61)], got = examine(jan, BASE, { seeds: [1, 2] });
    assert.equal(got.length, jan.length);
    assert.deepEqual([weigh(jan).length, weigh(BASE).length], [jan.length * WEIGHT.j, BASE.length]);
    for (const p of ['jA', 'jB', 'jC']) {
        const mine = jan.filter(r => r.subject === p), others = jan.filter(r => r.subject !== p), hits = train => [1, 2].map(seed => {
            const m = trainModel('squat', train, { seed });
            return mine.map(r => (voteOf(m, r.features).label === r.condition ? 1 : 0));
        });
        const mean = h => mine.map((_, i) => (h[0][i] + h[1][i]) / 2);
        assert.deepEqual(got.filter(r => r.subject === p).map(r => r.after), mean(hits([...BASE, ...others.flatMap(r => Array(WEIGHT.j).fill(r))])), p + ' 加上別人');
        assert.deepEqual(got.filter(r => r.subject === p).map(r => r.before), mean(hits(BASE)), p + ' 沒加');
    }
    // 這三個人的界線比較高：沒看過這種人的 AI 會多說前傾，看過別人以後變準
    const sum = key => got.reduce((n, r) => n + r[key], 0);
    assert.ok(sum('after') > sum('before'), sum('before') + ' → ' + sum('after'));
});

test('只有一個人：沒有別人可以教，只考現在的 AI，寫清楚要 2 位', () => {
    const got = examine(rows('jA', 50), BASE, { seeds: [1] });
    assert.ok(got.every(r => r.before === null && r.after === null && (r.now === 0 || r.now === 1)));
    const text = reportText({ jan: got, old: [] });
    assert.match(text, /至少要 2 位才比得出來/);
    assert.doesNotMatch(text, /要不要換/);
});

test('以前沒看過的人重考：公開資料一次留一個，火柴人不用考；1 月沒做的動作不用考', () => {
    const jan = [...rows('jA', 60), ...rows('jB', 60)], got = recheck(BASE, jan);
    assert.deepEqual([...new Set(got.map(r => r.subject))], ['m01', 's001', 's002']);
    const one = BASE.filter(r => r.subject === 's001'), rest = BASE.filter(r => r.subject !== 's001');
    const m = trainModel('squat', weigh([...rest, ...jan]), { seed: 1 }), before = trainModel('squat', rest, { seed: 1 }), ok = (model, r) => (voteOf(model, r.features).label === r.condition ? 1 : 0);
    assert.deepEqual(got.filter(r => r.subject === 's001').map(r => [r.before, r.after]), one.map(r => [ok(before, r), ok(m, r)]));
    assert.deepEqual(recheck(BASE, jan.map(r => ({ ...r, workout: 'lunge' }))), []);
    assert.ok(Object.hasOwn(SOURCES, 'j'));
});

test('要不要換：三條都成立才換；剛好在線上的算過', () => {
    const made = (n, condition, before, after) => Array.from({ length: n }, (_, i) => ({ subject: 'jA', workout: 'squat', condition, before: i < before ? 1 : 0, after: i < after ? 1 : 0 }));
    const old = (before, after) => made(100, 'good', before, after), say = (jan, o) => { const v = verdict(jan, o); return [v.change, ...v.lines.map(l => l.ok)]; };
    const good = made(50, 'good', 45, 45);
    assert.deepEqual(say([...good, ...made(50, 'lean', 30, 32)], old(90, 90)), [true, true, true, true], '剛好多 2 個百分點');
    assert.deepEqual(say([...good, ...made(50, 'lean', 30, 31)], old(90, 90)), [false, false, true, true], '只多 1 個，不值得換');
    assert.deepEqual(say([...made(50, 'good', 45, 44), ...made(50, 'lean', 30, 40)], old(90, 90)), [false, true, false, true], '做對的多被說錯 1 下');
    assert.deepEqual(say([...good, ...made(50, 'lean', 30, 40)], old(90, 89)), [true, true, true, true], '舊的剛好少 1 個百分點');
    assert.deepEqual(say([...good, ...made(50, 'lean', 30, 40)], old(90, 88)), [false, true, true, false], '舊的少 2 個：忘掉了');
    assert.deepEqual([PLAN.gain, PLAN.drop, PLAN.seeds.length], [0.02, 0.01, 5]);
    assert.equal(verdict([{ subject: 'jA', workout: 'squat', condition: 'good', before: null, after: null }], []), null);
});

test('存成表再讀回來一樣，棒式也收；別的來源不能冒充', () => {
    const jan = [...rows('jA', 60, 1), { ...rows('jB2', 60, 1)[0], workout: 'plank', condition: 'sag', ruleErrors: ['sag'], features: { seconds: 10, sway: null, broken: null, sag: 18, pike: -18 } }].map(r => ({ ...r, file: ['jan', r.subject.slice(1), r.workout, r.condition].join('_') }));
    const table = rowsTable(jan, JAN_SOURCE), back = readRowsTable(JSON.stringify(table));
    assert.deepEqual(back.map(r => [r.subject, r.workout, r.condition, r.features.lean ?? r.features.sag]), jan.map(r => [r.subject, r.workout, r.condition, r.features.lean ?? r.features.sag]));
    assert.match(table.source, /沒有名字、影像、骨架/);
    for (const [key, value] of [['s', 'ja'], ['s', 'j'], ['s', 'jABCDEFGHI'], ['s', 'jA_'], ['f', 'jan_A_squat_good_王小明'], ['w', 'constructor'], ['c', 'cave']]) {
        const t = JSON.parse(JSON.stringify(table));
        t.rows[0][key] = value;
        assert.throws(() => readRowsTable(JSON.stringify(t)), Error, key + ' ' + value);
    }
});

test('命令列：兩位的棒式從頭跑到印出要不要換；參數不對說用法；沒有能用的檔案說清楚', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'retrain-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    await assert.rejects(main([]), /用法/);
    await assert.rejects(main([dir, '--out']), /用法/);
    await assert.rejects(main([dir]), /沒有「做對、故意做錯」的錄製檔/);
    for (const code of ['I', 'J']) for (const c of ['good', 'sag', 'pike']) await writeFile(join(dir, code + c + '.json'), syntheticSet(code, 'plank', c).text);
    const text = await main([dir, '--rows', join(dir, 'rows.txt')]);
    assert.match(text, /^# 1 月的人考 AI（2 位、6 下/);
    assert.match(text, /有電腦畫的人，不是真人/);
    assert.match(text, /\*\*(換|不換)。\*\*/);
    assert.equal(readRowsTable(await readFile(join(dir, 'rows.txt'), 'utf8')).length, 6);
});
