// 深蹲要蹲多深才算到位（12/22，問老師用）：三份有標深度的公開資料，標「做對」和「太淺」的人最低蹲到膝蓋幾度、「到位」的門檻改成幾度會怎樣
// 為什麼要做：網站 90° 以下算到位（老師 10/12 定的），三份資料各自都看到做對的人蹲得更深；放在一起、用同一種算法，問老師時才好比
//   只試算，網站的門檻沒有改；結果在 docs/public-data.md、研究成果頁「要問老師的」
// 用法（在專案資料夾，三份可以只給有的）：
//   node tools/squat-depth.mjs --ec3d datasets/ec3d/ec3d.json --zenodo datasets/zenodo-squat --alex datasets/alexgym [--out 報告.md]
// 只算網站數到、看角度數的那幾下（正面數的沒有角度）；每一份怎麼轉成網站看得懂的、有什麼限制，見各自的工具和文件
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { SQUAT_CONFIG } from '../js/analysis/squat.js';
import { analyzeAll } from './ec3d.mjs';
import { analyzeFolder } from './zenodo-squat.mjs';
import { analyzeExercise, depthRows, quantile, EXERCISES, DEPTH_TRIALS } from './alexgym.mjs';

// 一群人的最低膝蓋角度 → 下數、四分之一、中位數、四分之三（和 ALEX-GYM-1 的報告同一種算法）
export function spread(mins) {
    const s = mins.filter(Number.isFinite).sort((a, b) => a - b);
    return { n: s.length, p25: quantile(s, 0.25), median: quantile(s, 0.5), p75: quantile(s, 0.75) };
}

// 門檻（limit 度以下算到位）→ 有幾下算到位
export const within = (mins, limit) => mins.filter(m => Number.isFinite(m) && m <= limit).length;

// 剛好數到 1 下、看角度數的那一下的最低角度；其他的（沒數到、多數、正面數的）不算
const single = list => list.filter(r => r.items.length === 1 && !r.items[0].front).map(r => r.items[0].min);

export async function ec3dSet(sequences) {
    const { results } = await analyzeAll(sequences);
    const of = label => single(results.filter(r => r.exercise === 'SQUAT' && r.label === label));
    return { name: 'EC3D', deep: { name: '做對', mins: of(1) }, shallow: { name: '太淺', mins: of(4) } };
}

export async function zenodoSet(folder) {
    const { results } = await analyzeFolder(folder);
    const of = name => single(results.filter(r => r.folder === name));
    return { name: 'Zenodo', deep: { name: '做對', mins: of('00_Standard') }, shallow: { name: '太淺', mins: of('01_Err_Shallow') } };
}

export async function alexSet(folder) {
    const squat = EXERCISES.find(e => e.id === 'squat');
    const set = await analyzeExercise(folder, squat, { seconds: squat.seconds });
    if (set.why) throw new Error(set.why);
    const [deep, shallow] = depthRows(set);
    return { name: 'ALEX-GYM-1', deep: { name: '屁股低於膝蓋', mins: deep.mins }, shallow: { name: '沒低於膝蓋', mins: shallow.mins } };
}

export function reportLines(sets) {
    const deg = v => (v === null ? '—' : v + '°');
    const lines = ['# 深蹲蹲多深：標「做對」和「太淺」的人最低蹲到幾度', '', '| 資料 | 標的 | 下數 | 四分之一 | 中位數 | 四分之三 |', '|---|---|---|---|---|---|'];
    for (const s of sets) {
        for (const g of [s.deep, s.shallow]) {
            const r = spread(g.mins);
            lines.push('| ' + s.name + ' | ' + g.name + ' | ' + r.n + ' | ' + deg(r.p25) + ' | ' + deg(r.median) + ' | ' + deg(r.p75) + ' |');
        }
    }
    lines.push('', '「到位」的門檻改成幾度會怎樣（只是試算，網站現在 ' + SQUAT_CONFIG.good + '°）：', '',
        '| 門檻 |' + sets.map(s => ' ' + s.name + ' ' + s.deep.name + '的算到位 | ' + s.name + ' ' + s.shallow.name + '的也算到位 |').join(''),
        '|---|' + sets.map(() => '---|---|').join(''));
    for (const limit of DEPTH_TRIALS) {
        lines.push('| ' + limit + '° |' + sets.map(s => [s.deep, s.shallow].map(g => ' ' + within(g.mins, limit) + '／' + spread(g.mins).n + ' |').join('')).join(''));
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
