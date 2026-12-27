// 1 月真的做錯的人，拿來考 AI，再教它一次（12/28，docs/january-plan.md「AI 要不要換成重新教過的」）
// 為什麼：網站的 AI 看過的錯，是拿真人做對的動作改出來的，不是真的有人做錯（docs/score.md「限制」）。1 月第一次有沒看過的人真的做錯
// 用法（在專案資料夾）：node tools/retrain.mjs 資料夾 [--out 結果.md] [--rows 1月.json]
//   資料夾和 tools/exam-report.mjs 用的一樣（網站下載的 zip 或 json，可以有子資料夾），只看「做對、故意做錯」的組；約 4 分鐘
//   1. 現在的 AI 考一次：這些人它都沒看過，這是正式的成績
//   2. 加上 1 月的人再教一次：一次留一個人不教，只拿來考他（同一個人兩邊都有，等於先看過考題）
//   3. 以前沒看過的人（公開資料，一次留一個人）重考：學會新的，不能忘掉舊的
//   4. 照錄影前寫好的三條規則說換不換；要換的話，最後一行印著怎麼做
// 只有代號和每一下量到的數字，沒有影像、骨架、名字
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import MODELS from '../js/analysis/ai-model.js';
import { voteOf } from '../js/analysis/ai-judge.js';
import { errorShort } from '../js/analysis/form.js';
import { trainModel } from '../js/analysis/forest.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { percentText } from '../js/data/metrics.js';
import { looksLikeRatings } from '../js/data/ratings.js';
import { WORKOUT_ORDER } from '../js/data/test-report.js';
import { buildDataset } from './dataset.mjs';
import { rulePrediction, weigh, SOURCES } from './evaluate.mjs';
import { readFolder } from './exam-report.mjs';
import { readRowsTable, rowsTable } from './real-mix.mjs';
import { spanOf, spanText } from './span.mjs';

// 錄影前先定好的（12/28）：練幾次看平均（換亂數就會差兩三下）、至少要多幾個百分點才值得換、舊的最多能少幾個
export const PLAN = { seeds: [1, 2, 3, 4, 5], gain: 0.02, drop: 0.01 };
export const JAN_SOURCE = '2027 年 1 月來錄影的人：做對、故意做錯的每一下，用網站的算法量的數字（只有代號，沒有名字、影像、骨架；tools/retrain.mjs）';
const PUBLIC = ['tools/data/mendeley-rows.json', 'tools/data/mmfit-rows.json'], CARTOON = 'A,B,C,D,E,F,G,H';

const of = (rows, w) => rows.filter(r => r.workout === w);
const people = rows => [...new Set(rows.map(r => r.subject))].sort();
const right = (model, r) => (voteOf(model, r.features).label === r.condition ? 1 : 0);

// 錄影日的檔案 → 每一下一列。代號前面加 j：實測的代號也是 A、B、C…，和訓練用的火柴人 A～H 同名，混在一起會被當成同一個人
//   other：不能用的幾下（YOLO 錄的：量的位置不一樣，網站的 YOLO 用另一個 AI）
export async function januaryRows(files) {
    const sets = await buildDataset(files.filter(f => /\.json$/i.test(f.name) && !looksLikeRatings(f.text)));
    const use = sets.rows.filter(r => r.family === 'mediapipe' && !r.blind);
    return {
        rows: use.map(r => ({ ...r, subject: 'j' + r.subject, file: ['jan', r.subject, r.workout, r.condition].join('_') })),
        other: sets.rows.length - use.length, redos: sets.redos, failed: sets.failed
    };
}

// 1 月的每一下，猜對是 1：now 現在的 AI（網站上的那一個）、rules 規則；
//   before、after 沒加、加上 1 月其他的人再教一次（after 沒看過這個人），練幾次的平均。只有一個人時沒有別人可以教，before、after 是 null
export function examine(jan, base, { seeds = PLAN.seeds, models = MODELS.models } = {}) {
    const out = jan.map(r => ({ ...r, now: right(models.find(m => m.workout === r.workout), r), rules: rulePrediction(r) === r.condition ? 1 : 0, before: null, after: null }));
    for (const w of WORKOUT_ORDER) {
        const mine = of(out, w), old = of(base, w), who = people(mine);
        if (who.length < 2 || !old.length) continue;
        for (const r of mine) r.before = r.after = 0;
        for (const seed of seeds) {
            const before = trainModel(w, old, { seed });
            for (const p of who) {
                const after = trainModel(w, weigh([...old, ...mine.filter(r => r.subject !== p)]), { seed });
                for (const r of mine.filter(x => x.subject === p)) { r.before += right(before, r) / seeds.length; r.after += right(after, r) / seeds.length; }
            }
        }
    }
    return out;
}

// 以前沒看過的人重考：公開資料一次留一個人，沒加、加上 1 月全部的人各教一次（1 月沒有做的動作不用考，AI 不會變）
export function recheck(base, jan, { seed = 1 } = {}) {
    const known = base.filter(r => Object.hasOwn(SOURCES, r.subject[0]));
    return WORKOUT_ORDER.filter(w => of(jan, w).length).flatMap(w => people(of(known, w)).flatMap(p => {
        const rest = of(base, w).filter(r => r.subject !== p), before = trainModel(w, rest, { seed }), after = trainModel(w, weigh([...rest, ...of(jan, w)]), { seed });
        return of(known, w).filter(r => r.subject === p).map(r => ({ ...r, before: right(before, r), after: right(after, r) }));
    }));
}

const rate = (rows, key) => (rows.length ? rows.reduce((n, r) => n + r[key], 0) / rows.length : null);
const points = x => (x >= 0 ? '多 ' : '少 ') + (Math.round(Math.abs(x) * 1000) / 10) + ' 個百分點';
// 要不要換：三條都成立才換（docs/january-plan.md，錄影前寫好的）
export function verdict(jan, old) {
    const used = jan.filter(r => r.after !== null), good = used.filter(r => r.condition === 'good');
    if (!used.length) return null;
    const gain = rate(used, 'after') - rate(used, 'before'), fair = rate(good, 'after') - rate(good, 'before');
    const each = WORKOUT_ORDER.filter(w => of(old, w).length).map(w => ({ w, d: rate(of(old, w), 'after') - rate(of(old, w), 'before') }));
    // 小數相減會差一點點（0.02 變成 0.0199999…）：剛好在線上的算過
    const least = (x, line) => x >= line - 1e-9;
    const lines = [
        { ok: least(gain, PLAN.gain), text: '1 月沒看過的人，猜對的至少多 ' + PLAN.gain * 100 + ' 個百分點：' + points(gain) },
        { ok: !good.length || least(fair, 0), text: '1 月做對的，沒有多被說錯：' + (good.length ? '判成做對的' + points(fair) : '沒有做對的組') },
        { ok: each.every(e => least(e.d, -PLAN.drop)), text: '以前沒看過的人，每個動作最多少 ' + PLAN.drop * 100 + ' 個百分點：' + (each.map(e => WORKOUTS[e.w].name + points(e.d)).join('、') || '沒有考') }
    ];
    return { change: lines.every(l => l.ok), lines };
}

const cell = (rows, key) => {
    const v = rows.some(r => r[key] === null) ? null : rate(rows, key);
    return v === null ? '—' : (Math.round(v * rows.length * 10) / 10) + '（' + percentText(v) + '）';
};
const row = cells => '| ' + cells.join(' | ') + ' |';
const table = (head, lines) => [row(head), row(head.map(() => '---')), ...lines.map(row)];
const span = (rows, key) => spanText(spanOf(people(rows).map(p => ({ source: '', person: p, ok: rows.filter(r => r.subject === p).reduce((n, r) => n + r[key], 0), all: rows.filter(r => r.subject === p).length }))));

export function reportText({ jan, old, bad = [], notes = [] }) {
    const kinds = WORKOUT_ORDER.flatMap(w => [...new Set(of(jan, w).map(r => r.condition))].map(c => of(jan, w).filter(r => r.condition === c)));
    const name = r => (r.condition === 'good' ? '做對' : '故意' + errorShort(r.condition)), wrong = jan.filter(r => r.condition !== 'good'), v = verdict(jan, old), both = jan.filter(r => r.after !== null);
    const out = ['# 1 月的人考 AI（' + people(jan).length + ' 位、' + jan.length + ' 下；`node tools/retrain.mjs` 印的）', ''];
    if (jan.some(r => r.synthetic)) out.push('**有電腦畫的人，不是真人：只能拿來彩排，數字不能寫進報告。**', '');
    out.push('## 第一次考：這些人 AI 都沒看過（正式的成績）', '',
        ...table(['動作', '這一組', '幾下', 'AI 猜對', '規則猜對', '再教一次以後（沒看過這個人）'], kinds.map(rows => [WORKOUTS[rows[0].workout].name, name(rows[0]), String(rows.length), cell(rows, 'now'), cell(rows, 'rules'), cell(rows, 'after')])), '');
    for (const [title, rows] of [['全部', jan], ['真的做錯的', wrong]]) {
        if (rows.length) out.push('- ' + title + '：AI ' + cell(rows, 'now') + '，95% 範圍 ' + span(rows, 'now') + '；規則 ' + cell(rows, 'rules') + '，95% 範圍 ' + span(rows, 'rules') + '（照人重抽；人少，只是大概）');
    }
    out.push('', '## 加上 1 月的人再教一次', '');
    if (both.length) {
        out.push(...table(['考誰', '幾下', '沒加', '加上 1 月的人'], [
            ['1 月的人：一次留一個不教，練 ' + PLAN.seeds.length + ' 次的平均', String(both.length), cell(both, 'before'), cell(both, 'after')],
            ...WORKOUT_ORDER.filter(w => of(old, w).length).map(w => ['以前沒看過的人：' + WORKOUTS[w].name + '（公開資料 ' + people(of(old, w)).length + ' 段）', String(of(old, w).length), cell(of(old, w), 'before'), cell(of(old, w), 'after')])
        ]), '', '## 要不要換（docs/january-plan.md 錄影前寫好的，三條都成立才換）', '', ...v.lines.map(l => '- ' + (l.ok ? '✓ ' : '✗ ') + l.text), '',
            v.change ? '**換。** 用 `--rows 1月.json` 存成表，再跑 `node tools/train.mjs --synthetic ' + CARTOON + ' --real ' + PUBLIC.join(',') + ',1月.json --yolo tools/data/yolo-rows.json --cv --module js/analysis/ai-model.js`' : '**不換。** 照樣寫進報告：試過了，沒有比較好。');
    } else out.push('只有 1 位，沒有別人可以教：至少要 2 位才比得出來。');
    const all = [...notes, ...bad.map(b => '沒有讀到：' + b)];
    if (all.length) out.push('', '## 要注意的', '', ...all.map(n => '- ' + n));
    return out.join('\n') + '\n';
}

// 網站現在的 AI 用的訓練資料：火柴人和公開資料的真人
export async function baseRows() {
    const { syntheticSubject } = await import('../tests/synthetic-sets.mjs');
    const cartoon = (await buildDataset(CARTOON.split(',').flatMap(c => syntheticSubject(c)))).rows;
    const real = (await Promise.all(PUBLIC.map(f => readFile(new URL('../' + f, import.meta.url), 'utf8')))).flatMap(readRowsTable);
    return [...cartoon, ...real];
}

export async function main(args) {
    const value = key => { const i = args.indexOf(key); return i < 0 ? null : args[i + 1] || ''; };
    const out = value('--out'), save = value('--rows'), dirs = args.filter((a, i) => !a.startsWith('--') && !['--out', '--rows'].includes(args[i - 1]));
    if (dirs.length !== 1 || out === '' || save === '') throw new Error('用法：node tools/retrain.mjs 資料夾 [--out 結果.md] [--rows 1月.json]');
    const { files, bad } = await readFolder(dirs[0]), jan = await januaryRows(files);
    if (!jan.rows.length) throw new Error('沒有「做對、故意做錯」的錄製檔');
    if (save) await writeFile(save, JSON.stringify(rowsTable(jan.rows, JAN_SOURCE)) + '\n');
    const base = await baseRows(), exam = examine(jan.rows, base);
    const text = reportText({
        jan: exam, old: exam.some(r => r.after !== null) ? recheck(base, jan.rows) : [], bad: [...bad, ...jan.failed.map(f => f.name + '：' + f.why)],
        notes: [...(jan.redos ? ['重錄過 ' + jan.redos + ' 組，只算最後一次'] : []), ...(jan.other ? ['YOLO 錄的 ' + jan.other + ' 下沒有算：網站的 YOLO 用另一個 AI'] : [])]
    });
    if (out) await writeFile(out, text);
    return text;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main(process.argv.slice(2)).then(t => process.stdout.write(t), err => { console.error(err.message); process.exitCode = 1; });
}
