// 對照：同一批影片、同一批骨架，換成別人寫好的計次規則，數得準不準（12/27，docs/baseline.md）
//   為什麼：只說「我們很準」，看不出是我們的規則有用，還是 AI 找關節點本來就準。骨架一模一樣，差的就只有規則
//   別人的規則：Pūioio（Sinclair 等人 2023，arXiv:2308.02420），也是手機、同一種骨架（BlazePose）、即時計次，論文寫得夠清楚，可以照著做：
//     深蹲看膝蓋、伏地挺身看手肘，角度小於 130° 是到底、大於 150° 是站直，到底再站直算一下
//   照論文做不到的：論文看不清楚的時候改看影片的光流（這裡只有骨架）。改成兩種都試：不管看不看得清楚都算、看不清楚就先不動
//     論文沒寫兩隻腳怎麼合：左、右、兩邊平均都試。六種裡挑成績最好的來比，不佔它便宜
//   再讓一步：把兩個門檻也調到最好（用考題的答案調，真的使用時做不到），深蹲、伏地挺身各調各的，看「一個角度、兩個門檻」最多能到哪裡
// 用法（在專案資料夾，約 40 秒）：
//   node tools/baseline.mjs --mmfit 標註資料夾 伏地挺身的錄製檔 深蹲的錄製檔 --rehab24 datasets/rehab24 [--rest 休息的錄製檔 剪片清單] [--out 報告.md]
//   資料怎麼準備見 docs/mmfit.md、docs/rehab24.md；只用來檢查，這裡只印數字
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeRecording, parseRecording } from '../js/data/replay-core.js';
import { percentText } from '../js/data/metrics.js';
import { parseLabels } from './mmfit.mjs';
import { countSummary, labelOf, range, VIEW_TEXT } from './rehab24.mjs';
import { restClips } from './totals.mjs';

export const PAPER = { low: 130, high: 150 }, SURE = 0.75;   // 論文的門檻；可信度低於 0.75 算看不清楚（論文也是 0.75）
// 33 個點的編號：深蹲看髖、膝、踝，伏地挺身看肩、肘、腕
const JOINTS = { squat: [[23, 25, 27], [24, 26, 28]], pushup: [[11, 13, 15], [12, 14, 16]] };
const SIDES = ['left', 'right', 'mean'], SIDE_TEXT = { left: '看左邊', right: '看右邊', mean: '兩邊平均' };
export const WAYS = SIDES.flatMap(side => [false, true].map(hold => ({ side, hold, ...PAPER })));
export const wayText = w => SIDE_TEXT[w.side] + (w.hold ? '，看不清楚先不動' : '') + '（' + w.low + '°、' + w.high + '°）';
// 調到最好：到底 80～150°、站直 110～175°，每 5° 一格，三種看哪一邊
const TUNED = SIDES.flatMap(side => Array.from({ length: 15 }, (_, i) => 80 + 5 * i).flatMap(low =>
    Array.from({ length: 14 }, (_, i) => 110 + 5 * i).filter(high => high > low).map(high => ({ side, hold: false, low, high }))));

function angle(p, [a, b, c], w, h) {
    const ux = (p[a].x - p[b].x) * w, uy = (p[a].y - p[b].y) * h, vx = (p[c].x - p[b].x) * w, vy = (p[c].y - p[b].y) * h, n = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    return n ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / n))) * 180 / Math.PI : NaN;
}
// 錄製檔（parseRecording 的結果）→ 每一格 { t（秒）, left, right, mean（度）, sure（六個點都看得清楚） }；沒偵測到人的格子不放
export function angleSeries(rec, workout) {
    const [L, R] = JOINTS[workout], { videoWidth: w, videoHeight: h } = rec.meta;
    return rec.frames.filter(f => f.raw).map(f => {
        const left = angle(f.raw, L, w, h), right = angle(f.raw, R, w, h);
        return { t: (f.t - rec.frames[0].t) / 1000, left, right, mean: (left + right) / 2, sure: [...L, ...R].every(i => f.raw[i].visibility >= SURE) };
    });
}
// 到底（小於 low）再站直（大於 high）算一下 → [{ bottom（最彎的那一刻，秒）, end（站直的那一刻） }]
export function countBy(series, { side, low, high, hold = false }) {
    const reps = [];
    let deep = null;
    for (const f of series) {
        if (hold && !f.sure) continue;
        const a = f[side];
        if (a < low) { if (!deep || a < deep.a) deep = { a, bottom: f.t }; } else if (a > high && deep) { reps.push({ bottom: deep.bottom, end: f.t }); deep = null; }
    }
    return reps;
}

// ---------- 讀資料：每一組 { line（算在哪一列）, workout, person, series, ours（我們數到的）, score(reps) → { ok, all, extra } } ----------
const read = async file => parseRecording(await readFile(file, 'utf8'));
const mine = async (rec, workout) => (await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout })).reps;
export async function mmfitSets(labelDir, dirs) {
    const labels = new Map(), sets = [];
    for (const name of await readdir(labelDir)) {
        const who = (/^(w\d{2})_labels\.csv$/.exec(name) || [])[1], got = who && parseLabels(await readFile(join(labelDir, name), 'utf8'));
        for (const r of (got && got.rows) || []) labels.set([who, r.exercise, r.start].join('|'), r.reps);
    }
    for (const [exercise, workout, name] of [['squats', 'squat', '深蹲'], ['pushups', 'pushup', '伏地挺身']]) for (const file of (await readdir(dirs[exercise])).sort()) {
        const m = /^(w\d{2})_(squats|pushups)_(\d{1,7})_A\.json$/.exec(file), label = m && m[2] === exercise ? labels.get([m[1], exercise, Number(m[3])].join('|')) : undefined;
        if (label === undefined) continue;
        const rec = await read(join(dirs[exercise], file));
        sets.push({ line: name + '，MM-Fit，整組次數全對', workout, person: m[1], series: angleSeries(rec, workout), ours: await mine(rec, workout), score: reps => ({ ok: reps.length === label ? 1 : 0, all: 1, extra: 0 }) });
    }
    return sets;
}
export async function rehabSets(dir) {
    const sets = [], all = JSON.parse(await readFile(join(dir, 'sets.json'), 'utf8')).filter(s => s.exercise === 6);   // 6：深蹲（tools/rehab24.mjs 的 EXERCISES）
    for (const view of ['side', 'half', 'front']) for (const set of all.filter(s => s.view === view)) {
        const file = join(dir, 'rec', set.name + '.json');
        if (!existsSync(file)) continue;
        const rec = await read(file), score = reps => {
            const at = reps.map(r => labelOf(r, set)), s = countSummary([{ counts: set.reps.map((_, i) => at.filter(a => a === i).length), extra: at.filter(a => a < 0) }]);
            return { ok: s.exact, all: s.reps, extra: s.extra };
        };
        sets.push({ line: '深蹲，REHAB24-6，' + VIEW_TEXT[view] + '，剛好數到一下', workout: 'squat', person: set.person, series: angleSeries(rec, 'squat'), ours: await mine(rec, 'squat'), score });
    }
    return sets;
}

// 組間休息：一下都不該數（tools/totals.mjs 的 restClips）；只選那一組的動作（深蹲、伏地挺身）
export async function restSets(dir, clips) {
    const sets = [];
    for (const { person, rec, workouts: [[workout, name]], inRest } of await restClips(dir, clips)) {
        sets.push({ line: '選' + name + '，在休息', workout, person, series: angleSeries(rec, workout), ours: await mine(rec, workout), score: reps => { const n = reps.filter(r => inRest(r.end)).length; return { ok: n ? 0 : 1, all: 1, extra: n }; } });
    }
    return sets;
}

// ---------- 比 ----------
const rate = rows => { const all = rows.reduce((n, r) => n + r.all, 0); return all ? rows.reduce((n, r) => n + r.ok, 0) / all : null; };
const share = rows => rows.reduce((n, r) => n + r.ok, 0) + '／' + rows.reduce((n, r) => n + r.all, 0) + '（' + percentText(rate(rows)) + '）';
export const scored = (sets, repsOf) => sets.map(s => ({ line: s.line, person: s.person, ...s.score(repsOf(s)) }));
const lines = sets => [...new Set(sets.map(s => s.line))];
// 每一列（一種考題）一樣重，平均最高的那一種寫法
export function best(sets, ways) {
    const mean = way => { const rows = scored(sets, s => countBy(s.series, way)), names = lines(sets); return names.reduce((n, name) => n + rate(rows.filter(r => r.line === name)), 0) / names.length; };
    return ways.map(way => ({ way, v: mean(way) })).reduce((a, b) => (b.v > a.v ? b : a)).way;
}
// 我們比它多幾個百分點，95% 範圍：照人重抽，同一個人的兩種成績一起抽
const point = v => (v > 0 ? '＋' : v < 0 ? '−' : '') + Math.abs(Math.round(v * 1000) / 10);
export function gap(a, b) {
    const rows = a.map((r, i) => ({ person: r.person, all: r.all, ok: b[i].ok - r.ok })), [lo, hi] = range(rows, rate);
    return point(rate(rows)) + '（' + point(lo) + '～' + point(hi) + '）';
}
// sets：要數對的；rests：休息，一下都不該數（只看亂數幾下，不拿來挑寫法）
export function reportText(sets, rests = []) {
    const names = lines(sets), paper = best(sets, WAYS), tuned = {};
    for (const workout of new Set(sets.map(s => s.workout))) tuned[workout] = best(sets.filter(s => s.workout === workout), TUNED);
    const three = list => [s => countBy(s.series, paper), s => countBy(s.series, tuned[s.workout]), s => s.ours].map(of => scored(list, of)), all = three(sets);
    const pick = (rows, name) => rows.filter(r => r.line === name), extra = rows => rows.reduce((n, r) => n + r.extra, 0), name = { squat: '深蹲', pushup: '伏地挺身' };
    const table = (cells, blank) => cells.map(c => '| ' + [...c, ...Array(blank).fill('')].join(' | ') + ' |'), resting = three(rests);
    return ['# 同一批骨架，換成別人的計次規則（`node tools/baseline.mjs` 印的）', '',
        '- 論文的規則：' + wayText(paper), ...Object.entries(tuned).map(([w, t]) => '- 門檻用答案調到最好，' + name[w] + '：' + wayText(t)), '',
        '| | 論文的規則 | 門檻調到最好 | 我們 | 我們比調到最好的多幾個百分點（95% 範圍） |', '|---|---|---|---|---|',
        ...table(names.map(n => { const three = all.map(rows => pick(rows, n)); return [n, ...three.map(share), gap(three[1], three[2])]; }), 0),
        ...table([['REHAB24-6 標註以外多數的', ...all.map(extra)]], 1),
        ...(rests.length ? table(lines(rests).map(n => [n + '（' + pick(resting[0], n).length + ' 段），亂數幾下', ...resting.map(rows => extra(pick(rows, n)))]), 1) : []), '',
        '## 論文的規則，六種寫法都試過', '', '| | ' + WAYS.map(wayText).join(' | ') + ' |', '|---|' + WAYS.map(() => '---').join('|') + '|',
        ...table(names.map(n => { const mine = sets.filter(s => s.line === n); return [n, ...WAYS.map(w => share(scored(mine, s => countBy(s.series, w))))]; }), 0)].join('\n') + '\n';
}

export async function main(args) {
    const take = (flag, n) => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, n + 1).slice(1); };
    const out = take('--out', 1), mm = take('--mmfit', 3), re = take('--rehab24', 1), rest = take('--rest', 2);
    if ((!mm && !re) || (mm && mm.length < 3) || (re && !re.length) || (rest && rest.length < 2) || (out && !out.length) || args.length) {
        throw new Error('用法：node tools/baseline.mjs --mmfit 標註資料夾 伏地挺身的錄製檔 深蹲的錄製檔 --rehab24 datasets/rehab24 [--rest 休息的錄製檔 剪片清單] [--out 報告.md]');
    }
    const text = reportText([...(mm ? await mmfitSets(mm[0], { pushups: mm[1], squats: mm[2] }) : []), ...(re ? await rehabSets(re[0]) : [])], rest ? await restSets(rest[0], rest[1]) : []);
    if (out) await writeFile(out[0], text);
    return text;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main(process.argv.slice(2)).then(t => process.stdout.write(t), err => { console.error(err.message); process.exitCode = 1; });
}
