// 總表的大數字一次算完，加上 95% 範圍（12/27，docs/baseline.md）
//   為什麼：98.4% 這種數字，換一批人來會差多少？範圍怎麼算見 tools/span.mjs
//   tools/ablation.mjs（拿掉一步會差多少）也用這裡的數字
// 用法（在專案資料夾，約 1 分半；沒有的資料可以不寫）：
//   node tools/totals.mjs --ec3d ec3d.json --zenodo 資料夾 --alex 資料夾 --mmfit 標註 伏地挺身的錄製檔 深蹲和弓箭步的錄製檔 --rest 休息的錄製檔 剪片清單 --mendeley 錄製檔 --rehab24 datasets/rehab24 [--out 報告.md | --json]
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { percentText } from '../js/data/metrics.js';
import { analyzeRecording, ANGLE_KEYS, parseRecording } from '../js/data/replay-core.js';
import * as ec3d from './ec3d.mjs';
import * as zenodo from './zenodo-squat.mjs';
import * as alex from './alexgym.mjs';
import * as mmfit from './mmfit.mjs';
import * as mendeley from './mendeley.mjs';
import * as rehab24 from './rehab24.mjs';
import { spanOf, spanText, sum } from './span.mjs';

export const TOTALS = {
    one: '數次數：側面，一段一下（EC3D、ALEX-GYM-1）', set: '數次數：一組約 10 下，整組全對（MM-Fit）',
    rehab: '數次數：深蹲、弓箭步，剛好數到一下（REHAB24-6）', table: '數次數：手撐桌子的伏地挺身，剛好數到一下（REHAB24-6）',
    good: '做對的，沒被說做錯', bad: '做錯的，抓得到', rest: '組間休息，一下都沒亂數（MM-Fit 的 209 段）', still: '人沒動，膝蓋的角度也沒跳（REHAB24-6，每格）'
};
const row = (total, line, source, person, ok, all = 1, more = {}) => ({ total, line: line + '，' + source, source, person, ok: Number(ok), all, ...more });
const only = r => (r.items.length === 1 && !r.items[0].front ? r.items[0] : null), errors = it => it.errors || [];

// 組間休息的錄製檔（MediaPipe 的）＋剪片清單（tools/real-activity.mjs 的 restSpans 說明）→ 每一段 { clip, person, rec, workouts（要選哪些動作去數）, inRest(秒) }
export async function restClips(dir, clips) {
    const out = [];
    for (const c of JSON.parse(await readFile(clips, 'utf8'))) {
        const file = join(dir, c.name + '_A.json'), before = c.kind === 'lead' || c.kind === 'before', next = before || c.kind === 'rest';
        if (!existsSync(file)) continue;
        const from = c.rest[0] - c.a + (before ? 0 : 1), to = c.rest[1] - c.a + (next ? 0.5 : 0);
        out.push({ clip: c.name, person: c.session, rec: parseRecording(await readFile(file, 'utf8')), workouts: c.exercise === 'squats' ? [['squat', '深蹲'], ['lunge', '弓箭步']] : [['pushup', '伏地挺身']], inRest: t => t > from && t <= to });
    }
    return out;
}

// 動作捕捉說膝蓋沒有動的格子（前後各 0.1 秒，每格變不到 STILL 度）：網站的角度和上一格也差不到 JUMP 度的有幾格 → [幾格沒跳, 共幾格]
const STILL = 0.15, JUMP = 0.5;
export async function stillFrames(set, rec, truth, workout) {
    const r = await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout }), side = [...'LR'].map(s => (s === 'L' ? 'LEFT' : 'RIGHT'));
    let ok = 0, all = 0;
    for (const s of side) {
        const at = ANGLE_KEYS.indexOf(s + '_KNEE'), knee = i => r.angles[i * ANGLE_KEYS.length + at], real = i => (truth[set.from + i] ? truth[set.from + i][s].knee : NaN);
        for (let i = 4; i < r.n - 3; i++) {
            if (!Number.isFinite(knee(i)) || !Number.isFinite(knee(i - 1)) || ![-3, -2, -1, 0, 1, 2, 3].every(d => Math.abs(real(i + d) - real(i + d - 1)) < STILL)) continue;
            all++;
            if (Math.abs(knee(i) - knee(i - 1)) < JUMP) ok++;
        }
    }
    return [ok, all];
}

// 每一份資料 → 每一段（每一下）對不對；和 docs/public-data.md 的總表同一套算法
//   rep：做對、做錯的那一下本身（item）、動作、別人標的答案，給 tools/ai-exam.mjs 拿同一批考 AI（12/28）
const READ = {
    async ec3d([file]) {
        const name = { squat: '深蹲', lunge: '弓箭步', plank: '棒式' }, { results } = await ec3d.analyzeAll(JSON.parse(await readFile(file, 'utf8')).sequences);
        return results.flatMap(r => {
            const it = only(r), rows = [row('one', name[r.workout], 'EC3D', r.subject, r.items.length === 1)];
            const rep = { rep: { item: it, workout: r.workout, truth: r.info.truth } };
            if (it && r.info.truth === 'good') rows.push(row('good', name[r.workout], 'EC3D', r.subject, !errors(it).length, 1, rep));
            else if (it && r.info.truth) rows.push(row('bad', name[r.workout] + '，' + r.info.name, 'EC3D', r.subject, errors(it).includes(r.info.truth), 1, rep));
            return rows;
        });
    },
    async zenodo([dir]) {
        const { results } = await zenodo.analyzeFolder(dir);
        return results.filter(r => r.info.truth === 'good' && only(r)).map(r => row('good', '深蹲', 'Zenodo', r.subject, !errors(only(r)).length, 1, { rep: { item: only(r), workout: 'squat', truth: 'good' } }));
    },
    async alex([dir]) {
        const { results, why } = await alex.analyzeExercise(dir, alex.EXERCISES.find(e => e.id === 'squat'));
        if (why) throw new Error('ALEX-GYM-1：' + why);
        return results.flatMap(r => {
            const rows = [row('one', '深蹲', 'ALEX-GYM-1', r.video, r.items.length === 1)], seen = r.items.some(it => !it.front), said = r.items.some(it => errors(it).includes('heel'));
            // 教練只評了腳掌有沒有貼地：說別的錯不算冤枉（only）
            const rep = truth => ({ rep: { item: r.items.find(it => !it.front), workout: 'squat', truth, only: 'heel' } });
            if (seen && r.labels.heel === 'ok') rows.push(row('good', '深蹲，只看腳跟', 'ALEX-GYM-1', r.video, !said, 1, rep('good')));
            if (seen && r.labels.heel === 'bad') rows.push(row('bad', '深蹲，腳跟離地', 'ALEX-GYM-1', r.video, said, 1, rep('heel')));
            return rows;
        });
    },
    async mmfit([labelDir, pushups, legs]) {
        const rows = [], labels = new Map();
        for (const name of await readdir(labelDir)) {
            const who = (/^(w\d{2})_labels\.csv$/.exec(name) || [])[1], got = who && mmfit.parseLabels(await readFile(join(labelDir, name), 'utf8'));
            for (const r of (got && got.rows) || []) labels.set([who, r.exercise, r.start].join('|'), r.reps);
        }
        for (const [exercise, dir, name] of [['squats', legs, '深蹲'], ['lunges', legs, '弓箭步'], ['pushups', pushups, '伏地挺身']]) for (const file of (await readdir(dir)).sort()) {
            const m = /^(w\d{2})_([a-z]+)_(\d{1,7})_A\.json$/.exec(file), truth = m && m[2] === exercise ? labels.get([m[1], exercise, Number(m[3])].join('|')) : undefined;
            if (truth === undefined) continue;
            const r = await mmfit.analyzeFile(await readFile(join(dir, file), 'utf8'), exercise);
            if (!r.why) rows.push(row('set', name, 'MM-Fit', m[1], r.items.length === truth));
        }
        return rows;
    },
    // 組間休息（起身、走動、喝水、撿東西）：做完 1 秒以後、下一組開始後 0.5 秒以前做完的都是亂數的（12/22 的算法，docs/mmfit.md「休息、起身時會不會多數」）
    async rest([dir, clips]) {
        const rows = [];
        for (const { clip, person, rec, workouts, inRest } of await restClips(dir, clips)) for (const [workout, name] of workouts) {
            const { reps } = await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout }), extra = reps.filter(r => inRest(r.end)).length;
            rows.push(row('rest', '選' + name + '，在休息', 'MM-Fit', person, !extra, 1, { extra, clip }));
        }
        return rows;
    },
    async mendeley([dir]) {
        const { videos } = await mendeley.collect(dir, i => i.side === 'A' && i.camera === 'side' && i.quality === 'good');
        return videos.flatMap(v => v.sides.A.items.filter(it => !it.front).map(it => row('good', mendeley.EXERCISES[v.exercise].name, 'Mendeley', v.subject, !errors(it).length, 1, { rep: { item: it, workout: mendeley.EXERCISES[v.exercise].workout, truth: 'good' } })));
    },
    async rehab24([dir]) {
        const rows = [], truths = new Map();
        for (const set of JSON.parse(await readFile(join(dir, 'sets.json'), 'utf8'))) {
            const file = join(dir, 'rec', set.name + '.json'), { name, workout } = rehab24.EXERCISES[set.exercise];
            if (!workout || !existsSync(file)) continue;
            const text = await readFile(file, 'utf8'), { counts } = await rehab24.scoreSet(set, text, null);
            rows.push(row(workout === 'pushup' ? 'table' : 'rehab', name + '，' + rehab24.VIEW_TEXT[set.view], 'REHAB24-6', set.person, counts.filter(c => c === 1).length, counts.length));
            if (workout === 'pushup' || set.view !== 'side') continue;
            if (!truths.has(set.video)) truths.set(set.video, rehab24.truthSeries(JSON.parse(await readFile(join(dir, 'truth', set.video + '.json'), 'utf8'))));
            rows.push(row('still', name + '，' + rehab24.VIEW_TEXT[set.view], 'REHAB24-6', set.person, ...await stillFrames(set, parseRecording(text), truths.get(set.video), workout)));
        }
        return rows;
    }
};
export const SOURCES = Object.keys(READ);
export async function allRows(paths) {
    const rows = [];
    for (const [key, args] of Object.entries(paths)) {
        const got = await READ[key](args);
        // 路徑差一層就一段都讀不到、也不會說（12/28 踩到）：少一份資料，合計就悄悄變了
        if (!got.length) throw new Error('--' + key + '：' + args.join(' ') + ' 裡沒有讀到任何一段，路徑對嗎');
        rows.push(...got);
    }
    return rows;
}

// ---------- 合起來 ----------
const people = rows => new Set(rows.map(r => r.source + '|' + r.person)).size;
export function summary(rows) {
    const list = keyRows => { const c = sum(keyRows); return { ...c, people: people(keyRows), span: spanOf(keyRows), extra: keyRows.reduce((n, r) => n + (r.extra || 0), 0) }; };
    return Object.keys(TOTALS).map(total => {
        const mine = rows.filter(r => r.total === total);
        return { total, ...list(mine), lines: [...new Set(mine.map(r => r.line))].map(line => ({ line, ...list(mine.filter(r => r.line === line)) })) };
    }).filter(t => t.all);
}
export function reportText(rows) {
    const cells = (name, t) => '| ' + [name + (t.extra ? '；共亂數 ' + t.extra + ' 下' : ''), t.ok + '／' + t.all, percentText(t.ok / t.all), spanText(t.span), t.people].join(' | ') + ' |', list = summary(rows);
    return ['# 大數字和 95% 範圍（`node tools/totals.mjs` 印的）', '', '| | 對的 | | 95% 範圍 | 幾個人 |', '|---|---|---|---|---|', ...list.map(t => cells('**' + TOTALS[t.total] + '**', t)), '',
        '## 分開看', '', '| | 對的 | | 95% 範圍 | 幾個人 |', '|---|---|---|---|---|', ...list.flatMap(t => t.lines.map(l => cells(l.line, l)))].join('\n') + '\n';
}

// --ec3d 檔案 --mmfit 三個資料夾 … → { ec3d: [檔案], mmfit: [三個] }
const COUNT = { mmfit: 3, rest: 2 };
export function parsePaths(args) {
    const paths = {};
    for (const key of SOURCES) {
        const at = args.indexOf('--' + key), n = COUNT[key] || 1;
        if (at < 0) continue;
        const got = args.splice(at, n + 1).slice(1);
        if (got.length < n || got.some(a => a.startsWith('--'))) throw new Error('--' + key + ' 後面要接 ' + n + ' 個路徑');
        paths[key] = got;
    }
    return paths;
}
export async function main(args) {
    const paths = parsePaths(args), json = args.includes('--json'), at = args.indexOf('--out'), out = at >= 0 ? args[at + 1] : null;
    if (!Object.keys(paths).length || (at >= 0 && !out) || args.length !== (json ? 1 : 0) + (at >= 0 ? 2 : 0)) throw new Error('用法見這個檔案最上面：node tools/totals.mjs ' + SOURCES.map(k => '--' + k + ' …').join(' ') + ' [--out 報告.md | --json]');
    const rows = await allRows(paths), text = json ? JSON.stringify(rows, (key, value) => (key === 'rep' ? undefined : value)) : reportText(rows);
    if (out) await writeFile(out, text);
    return text;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main(process.argv.slice(2)).then(t => process.stdout.write(t), err => { console.error(err.message); process.exitCode = 1; });
}
