// 疲勞分析準不準（12/27，docs/fatigue.md）：MM-Fit 的真人，同一個人同一個動作連做三組，每組約 10 下
//   問三件事：還不累的會不會亂說（第 1 組、不太會累的深蹲和弓箭步）、撐不住的說不說得出來（沒做滿就停的）、運動中會不會太早提醒
// 用法（在專案資料夾）：node tools/fatigue.mjs 標註資料夾 錄製檔資料夾 [第二個錄製檔資料夾…] [--side A|B] [--out 報告.md]
//   資料夾和 tools/mmfit.mjs 一樣（標註：wXX_labels.csv；錄製檔：wXX_<動作>_<開始的格數>_A.json 是 MediaPipe、_B.json 是 YOLO）
//   原始資料、錄製檔不放進 repo（CC BY 4.0，docs/mmfit.md）；這裡只印代號和數字
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRecording } from '../js/data/replay-core.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { WorkoutTracker } from '../js/analysis/tracker.js';
import { fatigueOf, fatigueSeries, FatigueWatch } from '../js/analysis/fatigue.js';
import { parseLabels, SIDES, TARGETS } from './mmfit.mjs';

const FULL = 10;       // MM-Fit 每一組要做 10 下

// 一個錄製檔 → { n（數到幾下）, tired（說累的字，null 是比不出來）, early（運動中第幾下提醒，0 是沒有） }
export function watchSet(rec, workout, side = 'A') {
    const m = rec.meta, pipe = new PosePipeline(), tracker = new WorkoutTracker(workout), watch = new FatigueWatch();
    pipe.nearByFacing = side === 'B';      // YOLO 沒有深度，哪一側比較近要看人朝哪邊（js/ai/models.js）
    let early = 0, seen = 0;
    for (const f of rec.frames) {
        tracker.update(pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight), f.t);
        if (tracker.items.length === seen) continue;
        seen = tracker.items.length;
        if (!early && watch.check(workout, tracker.items)) early = seen;
    }
    const f = fatigueOf(fatigueSeries(workout, tracker.items));
    return { n: seen, tired: f && f.enough ? f.signs.map(s => s.text) : null, early };
}

// 標註、錄製檔 → 每一組一列 { who, exercise, set（這個人這個動作的第幾組）, label（真的做幾下）, …watchSet }
export async function readSets(labelDir, recDirs, side = 'A') {
    const labels = new Map(), sets = [];
    for (const name of (await readdir(labelDir)).sort()) {
        const who = (/^(w\d{2})_labels\.csv$/.exec(name) || [])[1], got = who && parseLabels(await readFile(join(labelDir, name), 'utf8'));
        for (const r of (got && got.rows) || []) labels.set(who + '|' + r.exercise + '|' + r.start, r.reps);
    }
    for (const dir of recDirs) for (const name of await readdir(dir)) {
        const m = /^(w\d{2})_(pushups|squats|lunges)_(\d{1,7})_([AB])\.json$/.exec(name);
        if (m && m[4] === side && labels.has(m[1] + '|' + m[2] + '|' + Number(m[3]))) sets.push({ who: m[1], exercise: m[2], start: Number(m[3]), path: join(dir, name) });
    }
    sets.sort((a, b) => a.exercise.localeCompare(b.exercise) || a.who.localeCompare(b.who) || a.start - b.start);
    const order = new Map();
    for (const s of sets) {
        const key = s.who + s.exercise;
        order.set(key, (order.get(key) || 0) + 1);
        Object.assign(s, { set: order.get(key), label: labels.get(s.who + '|' + s.exercise + '|' + s.start) }, watchSet(parseRecording(await readFile(s.path, 'utf8')), TARGETS[s.exercise].workout, side));
    }
    return sets;
}

const name = s => s.who + ' ' + TARGETS[s.exercise].name + ' 第 ' + s.set + ' 組';
export function reportText(sets, side = 'A') {
    const out = ['# 疲勞分析：MM-Fit 的 ' + sets.length + ' 組（' + (side === 'A' ? 'MediaPipe' : 'YOLO') + '；`node tools/fatigue.mjs` 印的）', '', '| 動作 | 第 1 組 | 第 2 組 | 第 3 組以後 | 比得出來 |', '|---|---|---|---|---|'];
    for (const [exercise, t] of Object.entries(TARGETS)) {
        const mine = sets.filter(s => s.exercise === exercise), cell = pick => { const l = mine.filter(s => pick(s.set)); return l.filter(s => s.tired && s.tired.length).length + '／' + l.length; };
        if (mine.length) out.push('| ' + t.name + ' | ' + cell(n => n === 1) + ' | ' + cell(n => n === 2) + ' | ' + cell(n => n > 2) + ' | ' + mine.filter(s => s.tired).length + '／' + mine.length + ' |');
    }
    out.push('', '格子裡是「說可能累了的幾組／幾組」。', '', '## 說累了的', '', ...sets.filter(s => s.tired && s.tired.length).map(s => '- ' + name(s) + '（標註 ' + s.label + ' 下）：' + s.tired.join('、')));
    out.push('', '## 沒做滿 ' + FULL + ' 下就停的', '', ...sets.filter(s => s.label < FULL).map(s => '- ' + name(s) + '，' + s.label + ' 下：' + (!s.tired ? '比不出來' : s.tired.length ? '說得出累（' + s.tired.join('、') + '）' : '沒有說累')));
    const early = sets.filter(s => s.early);
    out.push('', '## 運動中就提醒「越來越淺了」的：' + early.length + '／' + sets.length + ' 組', '', ...early.map(s => '- ' + name(s) + '：第 ' + s.early + ' 下' + (s.tired && s.tired.length ? '' : '，做完看沒有變淺')));
    return out.join('\n') + '\n';
}

export async function main(args) {
    const take = flag => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, 2)[1]; };
    const out = take('--out'), side = take('--side') || 'A', [labelDir, ...recDirs] = args;
    if (!labelDir || !recDirs.length || !SIDES.includes(side)) throw new Error('用法：node tools/fatigue.mjs 標註資料夾 錄製檔資料夾 [第二個…] [--side A|B] [--out 報告.md]');
    const text = reportText(await readSets(labelDir, recDirs, side), side);
    if (out) await writeFile(out, text);
    return text;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main(process.argv.slice(2)).then(t => process.stdout.write(t), err => { console.error(err.message); process.exitCode = 1; });
}
