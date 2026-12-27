// AI 考真人（12/28，docs/score.md「AI 和規則用同一把尺」）：別人標過對錯的真人，同一批、每一下，AI 和規則各說對幾下
//   為什麼：以前考 AI 的錯，是和練習題一樣的做法改出來的，考得很高（弓箭步 96%）；換成物理治療師標的真人，做對的一半被說成做錯，才發現
//   五份公開資料（和總表同一批，tools/totals.mjs）：做對的沒被說做錯、做錯的說得出是哪一種
//     訓練時看過的人（Mendeley）：那個人不教，重新訓練一次再考他；其他三份從來沒有拿來訓練
//   REHAB24-6（側面）：物理治療師標了每一下對不對，沒寫錯在哪裡
// 用法（在專案資料夾，約 2 分鐘；沒有的資料可以不寫，路徑和 tools/totals.mjs 一樣）：
//   node tools/ai-exam.mjs --ec3d ec3d.json --zenodo 資料夾 --alex 資料夾 --mendeley 錄製檔 --rehab24 datasets/rehab24 [--out 報告.md]
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import MODELS from '../js/analysis/ai-model.js';
import { voteOf } from '../js/analysis/ai-judge.js';
import { itemFeatures } from '../js/analysis/features.js';
import { trainModel } from '../js/analysis/forest.js';
import { percentText } from '../js/data/metrics.js';
import { readRowsTable } from './real-mix.mjs';
import { EXERCISES, VIEW_TEXT, scoreSet } from './rehab24.mjs';
import { allRows, parsePaths } from './totals.mjs';
import { cartoonRows } from './train.mjs';
import { spanOf, spanText, sum } from './span.mjs';

// 網站現在的 AI；leave：那個人不教，重新訓練（訓練的資料和 tools/train.mjs 一樣）。同一個人、同一個動作只練一次
export async function examiner({ base = null } = {}) {
    const site = new Map(MODELS.models.map(m => [m.workout, m])), trained = new Map();
    const rows = base || [...await cartoonRows(MODELS.subjects), ...(await Promise.all(['mendeley', 'mmfit'].map(f => readFile(new URL('data/' + f + '-rows.json', import.meta.url), 'utf8')))).flatMap(readRowsTable)];
    return (workout, subject = null) => {
        if (!subject || !rows.some(r => r.workout === workout && r.subject === subject)) return site.get(workout);
        const key = workout + '|' + subject;
        if (!trained.has(key)) trained.set(key, trainModel(workout, rows.filter(r => r.subject !== subject)));
        return trained.get(key);
    };
}

// 一下 → AI 說對了沒：做對的要說做對（教練只評腳掌的，沒說腳跟離地就對）、做錯的要說得出是哪一種
export function right(model, { item, workout, truth, only }) {
    const { label } = voteOf(model, itemFeatures(workout, item));
    return truth === 'good' && only ? label !== only : label === truth;
}

export async function examRows(paths) {
    const { rehab24, ...known } = paths, of = await examiner(), out = [];
    for (const r of await allRows(known)) {
        if (r.rep) out.push({ group: r.total, line: r.line, source: r.source, person: r.person, all: 1, rules: r.ok, ai: Number(right(of(r.rep.workout, r.source === 'Mendeley' ? r.person : null), r.rep)) });
    }
    for (const set of rehab24 ? JSON.parse(await readFile(join(rehab24[0], 'sets.json'), 'utf8')) : []) {
        const { name, workout } = EXERCISES[set.exercise], file = join(rehab24[0], 'rec', set.name + '.json');
        if (!workout || set.view !== 'side' || !existsSync(file)) continue;
        for (const r of (await scoreSet(set, await readFile(file, 'utf8'), null)).reps) {
            if (!r.label || r.ai === null) continue;
            const { correct } = r.label, said = r.errors.length > 0;
            out.push({ group: correct ? 'good24' : 'bad24', line: name + '，' + VIEW_TEXT.side, source: 'REHAB24-6', person: r.person, all: 1, rules: Number(said !== correct), ai: Number((r.ai !== 'good') !== correct) });
        }
    }
    return out;
}

const GROUPS = {
    good: '五份公開資料：做對的，沒被說做錯', bad: '五份公開資料：做錯的，說得出是哪一種',
    good24: 'REHAB24-6：物理治療師說做對的，沒被說做錯', bad24: 'REHAB24-6：物理治療師說做錯的（沒寫錯在哪），有說任何一種錯'
};
export function reportText(rows) {
    const cell = (list, key) => { const mine = list.map(r => ({ ...r, ok: r[key] })), c = sum(mine); return [c.ok + '／' + c.all + '（' + percentText(c.ok / c.all) + '）', spanText(spanOf(mine))]; };
    const line = (name, list) => '| ' + [name, ...cell(list, 'ai'), ...cell(list, 'rules'), new Set(list.map(r => r.source + '|' + r.person)).size].join(' | ') + ' |';
    const out = ['# AI 考真人（`node tools/ai-exam.mjs` 印的）', '', '| | AI | 95% 範圍 | 規則 | 95% 範圍 | 幾個人 |', '|---|---|---|---|---|---|'];
    for (const [group, name] of Object.entries(GROUPS)) {
        const mine = rows.filter(r => r.group === group);
        if (mine.length) out.push(line('**' + name + '**', mine), ...[...new Set(mine.map(r => r.line))].map(l => line(l, mine.filter(r => r.line === l))));
    }
    return out.join('\n') + '\n';
}

export async function main(args) {
    const paths = parsePaths(args), at = args.indexOf('--out'), out = at >= 0 ? args[at + 1] : null;
    if (!Object.keys(paths).length || (at >= 0 && !out) || args.length !== (at >= 0 ? 2 : 0)) throw new Error('用法見這個檔案最上面：node tools/ai-exam.mjs --ec3d … --zenodo … --alex … --mendeley … --rehab24 …');
    const text = reportText(await examRows(paths));
    if (out) await writeFile(out, text);
    return text;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main(process.argv.slice(2)).then(t => process.stdout.write(t), err => { console.error(err.message); process.exitCode = 1; });
}
