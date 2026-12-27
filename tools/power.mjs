// 「提示有沒有用」要幾個人才看得出來（12/27，docs/january-plan.md）：錄影以前先用真人的誤差模擬，決定看哪一把尺、找幾個人
// 用法（在專案資料夾）：node tools/power.mjs [MM-Fit 錄製檔資料夾…] [--runs 1000]
//   有給資料夾：先量「沒有人提示，同一個人連做三組會差多少」，NOISE 的數字就是這樣來的（錄製檔：wXX_squats_<開始的格數>_A.json，和 tools/mmfit.mjs 一樣）
//   沒給資料夾：直接用量好的 NOISE 模擬，印出表格
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeRecording, parseRecording } from '../js/data/replay-core.js';
import { TRIAL, luckChance } from '../js/data/trial-report.js';
import { SQUAT } from '../js/analysis/squat.js';

// 真人的誤差（標準差，12/27 量的）：
//   rep：一組裡每一下差幾度。錄影日是側面拍，用側面拍、網站自己量的：REHAB24-6 固定機位 14 段，中間值 4.6°；Mendeley 手機拍的 22 個人 5.2°。正面換算的（MM-Fit）只有 2°，太樂觀
//   set：沒有人提示，第 3 組和第 1 組的平均差幾度：MM-Fit 21 個人，每人三組（平均差 2°，標準差 2.5°）
export const NOISE = { rep: 5, set: 2.5 };
// 三種人（平均差幾度才平行、人和人差幾度）：第一種照 REHAB24-6 的 9 個人（做對的那幾組平均差 22°，人和人差 8°，取整數）；第三種照 MM-Fit 的 21 個人；中間那種是假設的
export const WHO = [
    { name: '平常不太練', base: 20, spread: 10 },
    { name: '偶爾練', base: 10, spread: 10 },
    { name: '常上健身房', base: -1.3, spread: 7.2 }
];
const PEOPLE = [8, 12, 16], GAINS = [5, 8, 12];
const OTHER = 0.1;      // 蹲得夠低，可是有別的錯（上身前傾、腳跟離地）的機會：只影響做對的比例
const LOWEST = -5;      // 提示不會讓人蹲得比這更低：網站看到比平行低 5° 就不會再喊了

const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const sd = l => Math.sqrt(l.reduce((a, b) => a + (b - mean(l)) ** 2, 0) / (l.length - 1));

// 固定的亂數（mulberry32）：每次印出來一樣
export function randomOf(seed) {
    let a = seed >>> 0;
    const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { next, normal: () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()) };
}

// n 個人（一半有提示），提示平均讓人低 gain 度（每個人不一樣，差一半）：模擬 runs 次，兩把尺各有幾成的機會說「提示有用」
// 回傳 { degrees, share（0～1）, lower（有提示的多低了幾度）, more（多做對幾成） }
export function simulate({ base, spread, gain, n, runs = 1000, seed = 27 }) {
    const { next, normal } = randomOf(seed), hit = { degrees: 0, share: 0 }, sum = { lower: 0, more: 0 };
    const set = level => {
        const today = level + NOISE.set / Math.SQRT2 * normal(), reps = Array.from({ length: 10 }, () => today + NOISE.rep * normal());
        return { short: mean(reps.map(v => Math.max(0, v))), share: reps.filter(v => v <= SQUAT.PARALLEL && next() > OTHER).length / 10 };
    };
    const person = coach => {
        const level = base + spread * normal(), first = set(level), down = coach ? Math.max(0, gain * (1 + normal() / 2)) : 0;
        const last = set(Math.min(level, Math.max(level - down, LOWEST)));
        return { lower: first.short - last.short, change: last.share - first.share };
    };
    for (let r = 0; r < runs; r++) {
        const [a, b] = [true, false].map(coach => Array.from({ length: n / 2 }, () => person(coach)));
        const of = key => [a.map(p => p[key]), b.map(p => p[key])];
        if (luckChance(...of('lower')) <= TRIAL.sure) hit.degrees++;
        if (luckChance(...of('change')) <= TRIAL.sure) hit.share++;
        sum.lower += mean(of('lower')[0]) - mean(of('lower')[1]);
        sum.more += mean(of('change')[0]) - mean(of('change')[1]);
    }
    return { degrees: hit.degrees / runs, share: hit.share / runs, lower: sum.lower / runs, more: sum.more / runs };
}

// ---------- 真人沒有提示，連做三組會差多少 ----------
// MM-Fit 的深蹲全部是正面拍，看不到大腿：從屁股降到站直的幾成（minRatio）換成大腿離水平幾度
//   屁股離腳踝的高度＝小腿·cos（往前傾幾度）＋大腿·sin（離水平幾度），大腿、小腿當作一樣長、小腿往前傾 28°
//   捷徑：28° 是假設的。同一個人三組都用同一個數字，組和組差多少幾乎不受影響；人平均差幾度會差 3～4°，所以只有「常上健身房」那一列用到它
const LEAN = 28;
export const levelOfRatio = ratio => Math.asin(Math.max(-1, Math.min(1, 2 * ratio - Math.cos(LEAN * Math.PI / 180)))) * 180 / Math.PI;

export async function noiseOf(dirs) {
    const people = new Map();
    for (const dir of dirs) for (const name of (await readdir(dir)).sort()) {
        const m = /^(w\d{2})_squats_(\d{1,7})_A\.json$/.exec(name);
        if (!m) continue;
        const rec = parseRecording(await readFile(join(dir, name), 'utf8'));
        const { reps } = await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout: 'squat' });
        const levels = reps.map(r => r.minRatio).filter(Number.isFinite).map(levelOfRatio);
        if (levels.length > 1) people.set(m[1], [...(people.get(m[1]) || []), { start: Number(m[2]), levels }]);
    }
    const three = [...people.values()].map(l => l.sort((a, b) => a.start - b.start).map(s => s.levels)).filter(l => l.length >= 3);
    if (three.length < 2) return null;
    const shift = three.map(l => mean(l[2]) - mean(l[0])), above = l => mean(l.map(v => Math.max(0, v)));
    return {
        people: three.length, rep: mean(three.flatMap(l => l.map(sd))), set: sd(shift), move: mean(shift.map(Math.abs)), mean: mean(three.map(l => mean(l[0]))), spread: sd(three.map(l => mean(l[0]))),
        still: three.filter(l => Math.abs(above(l[0]) - above(l[2])) < TRIAL.clear).length      // 「還差幾度」前後差不到 5° 的人
    };
}

const one = x => Math.round(x * 10) / 10, whole = x => Math.round(x * 100) + '%';
export function reportText(runs = 1000, noise = null) {
    const out = ['# 「提示有沒有用」要幾個人（`node tools/power.mjs` 印的，每一格模擬 ' + runs.toLocaleString('en-US') + ' 次）', ''];
    if (noise) out.push('真人（MM-Fit）' + noise.people + ' 個人，沒有提示連做三組：一組裡每一下差 ' + one(noise.rep) + '°；第 3 組和第 1 組平均差 ' + one(noise.move) + '°（標準差 ' + one(noise.set) + '°）；平均離水平 ' + one(noise.mean) + '°，人和人差 ' + one(noise.spread)
        + '°。「還差幾度」前後差不到 ' + TRIAL.clear + '° 的有 ' + noise.still + ' 個人。', '');
    out.push('每一格：看度數／看做對的比例，看得出「提示有用」的機會。', '', '| 找誰 | 幾個人 | ' + GAINS.map(g => '提示讓人低 ' + g + '°').join(' | ') + ' | 提示其實沒有用 |', '|---|---|' + GAINS.map(() => '---|').join('') + '---|');
    for (const who of WHO) for (const n of PEOPLE) {
        const cells = [...GAINS, 0].map(gain => { const r = simulate({ ...who, gain, n, runs }); return whole(r.degrees) + '／' + whole(r.share); });
        out.push('| ' + who.name + '（平均差 ' + Math.max(0, one(who.base)) + '°） | ' + n + ' 人 | ' + cells.join(' | ') + ' |');
    }
    return out.join('\n') + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    const args = process.argv.slice(2), at = args.indexOf('--runs'), runs = at >= 0 ? Number(args[at + 1]) : 1000, dirs = args.filter((a, i) => at < 0 || (i !== at && i !== at + 1));
    if (!(runs > 0)) { console.error('用法：node tools/power.mjs [MM-Fit 錄製檔資料夾…] [--runs 1000]'); process.exitCode = 1; }
    else process.stdout.write(reportText(runs, dirs.length ? await noiseOf(dirs) : null));
}
