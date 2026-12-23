// 深蹲要蹲多深才算到位（12/22 問老師用；12/23 使用者決定照專業的標準）：三份有標深度的公開資料，標「夠深」和「太淺」的人蹲到最低時，
//   大腿離水平幾度（0 是大腿和地面平行、負的是屁股比膝蓋低）、膝蓋彎到幾度；「到位」用哪一種量法、訂在幾度，最分得開
//   結果在 docs/standards.md、docs/public-data.md、研究成果頁「深蹲蹲多深」
// 用法（在專案資料夾，三份可以只給有的）：
//   node tools/squat-depth.mjs --ec3d datasets/ec3d/ec3d.json --zenodo datasets/zenodo-squat --alex datasets/alexgym [--out 報告.md]
// 只算網站數到、看角度數的那幾下（正面數的沒有角度）；每一份怎麼轉成網站看得懂的、有什麼限制，見各自的工具和文件
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { SQUAT } from '../js/analysis/squat.js';
import { analyzeAll } from './ec3d.mjs';
import { analyzeFolder } from './zenodo-squat.mjs';
import { analyzeExercise, quantile, EXERCISES } from './alexgym.mjs';

// 比哪幾種門檻：看膝蓋幾度、看大腿離水平幾度。old：12/24 以前（老師 10/12 定的）；now：網站現在
export const TRIALS = [
    { by: 'min', limit: 90, name: '膝蓋 90° 以下', old: true },
    { by: 'min', limit: 80, name: '膝蓋 80° 以下' },
    { by: 'min', limit: 70, name: '膝蓋 70° 以下' },
    { by: 'level', limit: 10, name: '大腿差 10° 以內' },
    { by: 'level', limit: SQUAT.PARALLEL, name: '大腿差 ' + SQUAT.PARALLEL + '° 以內', now: true },
    { by: 'level', limit: 0, name: '大腿平行或更低' }
];

// 一群人的數字 → 下數、四分之一、中位數、四分之三（蹲得最深的排前面；和 ALEX-GYM-1 的報告同一種算法）
export function spread(values) {
    const s = values.filter(Number.isFinite).sort((a, b) => a - b);
    return { n: s.length, p25: quantile(s, 0.25), median: quantile(s, 0.5), p75: quantile(s, 0.75) };
}

// 門檻（limit 以下算到位）→ 有幾下算到位
export const within = (values, limit) => values.filter(v => Number.isFinite(v) && v <= limit).length;

// 剛好數到 1 下、看角度數的那一下；其他的（沒數到、多數、正面數的）不算
const single = list => list.filter(r => r.items.length === 1 && !r.items[0].front).map(({ items: [{ min, level }] }) => ({ min, level }));

export async function ec3dSet(sequences) {
    const { results } = await analyzeAll(sequences);
    const of = label => single(results.filter(r => r.exercise === 'SQUAT' && r.label === label));
    return { name: 'EC3D', deep: { name: '做對', reps: of(1) }, shallow: { name: '太淺', reps: of(4) } };
}

export async function zenodoSet(folder) {
    const { results } = await analyzeFolder(folder);
    const of = name => single(results.filter(r => r.folder === name));
    return { name: 'Zenodo', deep: { name: '做對', reps: of('00_Standard') }, shallow: { name: '太淺', reps: of('01_Err_Shallow') } };
}

export async function alexSet(folder) {
    const squat = EXERCISES.find(e => e.id === 'squat');
    const set = await analyzeExercise(folder, squat, { seconds: squat.seconds });
    if (set.why) throw new Error(set.why);
    const of = deep => single(set.results.filter(r => r.depth === deep));
    return { name: 'ALEX-GYM-1', deep: { name: '屁股低於膝蓋', reps: of(true) }, shallow: { name: '沒低於膝蓋', reps: of(false) } };
}

const valuesOf = (group, by) => group.reps.map(r => r[by]);

export function reportLines(sets) {
    const deg = v => (v === null ? '—' : v + '°');
    const lines = ['# 深蹲蹲多深：標「夠深」和「太淺」的人蹲到最低時', '',
        '大腿離水平幾度：0° 是大腿和地面平行，負的是屁股比膝蓋低。四分之一、中位數、四分之三：從蹲最深的開始排。', '',
        '| 資料 | 標的 | 下數 | 大腿離水平（四分之一／中位數／四分之三） | 膝蓋（四分之一／中位數／四分之三） |', '|---|---|---|---|---|'];
    for (const s of sets) {
        for (const g of [s.deep, s.shallow]) {
            const [level, min] = ['level', 'min'].map(by => spread(valuesOf(g, by))), cell = r => [r.p25, r.median, r.p75].map(deg).join('／');
            lines.push('| ' + s.name + ' | ' + g.name + ' | ' + g.reps.length + ' | ' + cell(level) + ' | ' + cell(min) + ' |');
        }
    }
    const both = key => sets.flatMap(s => s[key].reps), all = { name: '合計', deep: { name: '夠深', reps: both('deep') }, shallow: { name: '太淺', reps: both('shallow') } };
    const columns = [...sets, all];
    lines.push('', '「到位」用哪一種量法、訂在幾度：', '',
        '| 門檻 |' + columns.map(s => ' ' + s.name + '：' + s.deep.name + '的算到位 | ' + s.name + '：' + s.shallow.name + '的也算到位 |').join(''),
        '|---|' + columns.map(() => '---|---|').join(''));
    for (const t of TRIALS) {
        lines.push('| ' + t.name + (t.now ? '（現在）' : t.old ? '（12/24 以前）' : '') + ' |'
            + columns.map(s => [s.deep, s.shallow].map(g => ' ' + within(valuesOf(g, t.by), t.limit) + '／' + g.reps.length + ' |').join('')).join(''));
    }
    return lines;
}

async function main(args) {
    const paths = {};
    let out = null;
    for (let i = 0; i < args.length; i++) {
        const flag = /^--(ec3d|zenodo|alex)$/.exec(args[i]);
        if (flag) paths[flag[1]] = args[++i];
        else if (args[i] === '--out') out = args[++i];
        else paths.bad = args[i];
    }
    if (paths.bad || !(paths.ec3d || paths.zenodo || paths.alex) || out === undefined) {
        console.error('用法：node tools/squat-depth.mjs [--ec3d ec3d.json] [--zenodo 資料夾] [--alex 資料夾] [--out 報告.md]（資料怎麼下載見 docs/public-data.md）');
        process.exitCode = 1;
        return;
    }
    const sets = [];
    try {
        if (paths.ec3d) sets.push(await ec3dSet(JSON.parse(await readFile(paths.ec3d, 'utf8')).sequences));
        if (paths.zenodo) sets.push(await zenodoSet(paths.zenodo));
        if (paths.alex) sets.push(await alexSet(paths.alex));
    } catch (err) {
        console.error('讀不到資料：' + (err instanceof SyntaxError ? '不是 JSON' : err.message));
        process.exitCode = 1;
        return;
    }
    const text = reportLines(sets).join('\n') + '\n';
    if (out) {
        await writeFile(out, text);
        console.log('報告存到 ' + out);
    } else {
        process.stdout.write(text);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
