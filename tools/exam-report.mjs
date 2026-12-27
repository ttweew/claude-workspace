// 錄影日的結果 → 書面報告 5.8 節（素材的表 5～7）和簡報「用了之後，人會不會變好」要填的字（12/26）
// 為什麼：數字都在「實測報表」（report.html）上，但是一格一格抄到報告、素材、簡報三個地方，很容易抄錯格。這裡用同一套函式算，直接印出整列
// 用法（在專案資料夾）：node tools/exam-report.mjs 資料夾 [--out 結果.md]
//   資料夾裡放網站下載的 zip 或 json、專家的 ratings_*.json（可以有子資料夾）
//   問卷（12/27，survey.html）：LINE 收到的結果整段貼成一個 .txt 放進來，只讀問卷那幾行，聊天的內容不會印出來
//   真人的錄製檔不放進 repo（repo 是公開的）；結果只有代號和數字，可以放
// 12/26 彩排過一次：電腦做的 8 個人、144 組、3 份評分檔，和網頁上的數字一樣（docs/devlog.md）
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { analyzeOne } from '../js/data/report-core.js';
import { markRedos, ruleTables, setResult, summarizeReport, FAMILY_NAME } from '../js/data/test-report.js';
import { degrees, missedText, shareText, trialSummary, trialVerdict, turnedText, TRIAL } from '../js/data/trial-report.js';
import { expertReport } from '../js/data/expert-report.js';
import { placeCell, placeLine, placeTables } from '../js/data/place-report.js';
import { tiredSummary, tiredText } from '../js/data/tired-report.js';
import { looksLikeRatings, readRatings } from '../js/data/ratings.js';
import { missingLines } from '../js/data/missing-sets.js';
import { TRY_REPS, readSurveys, surveyLines, surveySummary } from '../js/data/survey.js';
import { percentText } from '../js/data/metrics.js';
import { metres } from '../js/data/exams.js';
import { datasetRows } from '../js/data/dataset.js';
import { readZip } from '../js/data/unzip.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { aiJudgeFeatures } from '../js/analysis/ai-judge.js';
import { rulePrediction } from './evaluate.mjs';
import { plankLines } from './plank-line.mjs';
import { gapSpan, spanOf, spanText, sum } from './span.mjs';

const wanted = name => /\.(json|txt)$/i.test(name) && !/(^|\/)(\.|__MACOSX)/.test(name);

// 資料夾 → [{ name, text }]：zip 打開來、一個一個檔案；讀不到的寫原因
export async function readFolder(dir) {
    const files = [], bad = [];
    const walk = async path => {
        for (const e of (await readdir(path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
            const p = join(path, e.name);
            if (e.isDirectory()) { if (!e.name.startsWith('.')) await walk(p); continue; }
            if (/\.zip$/i.test(e.name)) {
                try {
                    const z = await readZip(new Blob([await readFile(p)]), wanted);
                    for (const f of z.files) files.push({ name: f.name, text: await f.blob.text() });
                    if (z.skipped) bad.push(e.name + '：裡面有 ' + z.skipped + ' 個檔案壞掉，跳過');
                } catch (err) { bad.push(e.name + '：' + err.message); }
            } else if (wanted(e.name)) files.push({ name: e.name, text: await readFile(p, 'utf8') });
        }
    };
    if (!(await stat(dir)).isDirectory()) throw new Error('要給資料夾');
    await walk(dir);
    return { files, bad };
}

// 檔案 → 每一組的結果、評分檔（和 js/pages/report.js 同一套）、問卷
export async function analyzeFiles(files) {
    const rows = [], ratings = [], bad = [], notes = [];
    for (const f of files) {
        if (/\.txt$/i.test(f.name)) { notes.push(f.text); continue; }
        try {
            if (looksLikeRatings(f.text)) { ratings.push(readRatings(f.text)); continue; }
            const r = await analyzeOne(f.text);
            const set = setResult(r.info, r.items, r.kind, r.startedAt, f.name, r.model, r.more);
            // 做對、故意做錯的每一下量到的數字（12/28）：考 AI、看棒式的門檻；錄的模型判斷不了這一種錯的（YOLO 沒有腳）不算
            rows.push(Object.assign(set, { measured: set.blind ? [] : datasetRows(r.info, r.items, { file: f.name }).map(d => ({ ...d, family: set.family })) }));
        } catch (err) { bad.push(f.name + '：' + (err instanceof SyntaxError ? '檔案壞了，讀不出來' : err.message)); }
    }
    // 全部的 .txt 接在一起讀：同一個人的結果出現在兩個檔案裡，也只算一次
    const surveys = readSurveys(notes.join('\n'));
    if (surveys.bad) bad.push(surveys.bad + ' 份問卷不完整，沒有算');
    return { rows: markRedos(rows), ratings, bad, surveys: surveys.people };
}

const kappaText = k => (typeof k === 'number' && Number.isFinite(k) ? (Math.round(k * 100) / 100).toFixed(2) : '—');
// 好幾個數字寫成一格：一樣的只寫一個，不一樣的寫範圍（79.4%～85%）
const span = (list, text) => {
    const t = [Math.min(...list), Math.max(...list)].map(text);
    return !list.length ? '—' : t[0] === t[1] ? t[0] : t.join('～');
};
const row = cells => '| ' + cells.join(' | ') + ' |';
const table = (head, lines) => [row(head), row(head.map(() => '---')), ...lines.map(row)];

const scoreSpan = people => { const s = spanOf(people.map(p => ({ source: '', person: p.code, ok: p.score, all: 100 }))); return [s.lo, s.hi].map(x => Math.round(x * 100)).join('～'); };

// 報告表 5-5 的格式：主要看大腿平均還差幾度，後面兩欄是做對的比例。專家的評分檔沒有度數，那兩格是「—」
const TRIAL_HEAD = ['', '人數', '大腿平均還差幾度（第 1 組 → 第 3 組）', '低了', '做對的比例（第 1 組 → 第 3 組）', '多了'];
const plus = x => (x === null ? '—' : (x > 0 ? '+' : '') + percentText(x));
function trialRows(s) {
    return s.groups.map(g => [g.coach ? '第 2 組有提示' : '第 2 組也不提示（對照）', String(g.people.length), g.lower === null ? '—' : degrees(g.shorts[0]) + ' → ' + degrees(g.shorts[2]), g.lower === null ? '—' : degrees(g.lower),
        g.people.length ? percentText(g.shares[0]) + ' → ' + percentText(g.shares[2]) : '—', plus(g.change)]);
}
// 有提示的人比沒提示的人多多少：靠運氣的機會、換一批人的 95% 範圍（照人重抽）
function trialLines(s) {
    const v = trialVerdict(s, percentText), wide = key => gapSpan(...s.groups.map(g => g.people.map(p => p[key]).filter(x => x !== null))), deg = wide('lower'), share = wide('change');
    const note = '（照人重抽；人少，只是大概）', main = s.low || s.share;
    return [...table(TRIAL_HEAD, trialRows(s)), '', '- 結論：' + v.head + '。' + v.why, '- 靠運氣的機會：' + percentText(main ? main.chance : null) + '（5% 以下才說提示有用）',
        ...(deg ? ['- 有提示的人多蹲低幾度，95% 範圍：' + deg.map(degrees).join('～') + note] : []),
        ...(s.low ? ['- 大腿低了 ' + TRIAL.clear + '° 以上的：有提示的 ' + s.groups[0].deeper + '／' + s.groups[0].measured + ' 人、沒提示的 ' + s.groups[1].deeper + '／' + s.groups[1].measured + ' 人'] : []),
        ...(shareText(s, percentText) ? ['- ' + shareText(s, percentText)] : []),
        ...(share ? ['- 做對的比例，有提示的人多進步幾個百分點，95% 範圍：' + share.map(x => Math.round(x * 100)).join('～') + note] : []), ...(missedText(s) ? ['- 網站沒數到、當作沒做對的：' + missedText(s)] : []),
        ...(turnedText(s) ? ['- ' + turnedText(s)] : []), ...s.left.map(p => '- 沒有算進來：受測者 ' + p.subject + '，' + p.why)];
}

// 做錯的抓到、做對的沒被說錯，合計和 95% 範圍（一個人一份，照人重抽；棒式的單位是一組，不加進來）
function basicSpans(rows, people) {
    const each = people.map(person => ({ person, s: summarizeReport(rows.filter(r => r.subject === person)) }));
    const caught = each.map(({ person, s }) => s.errors.filter(e => e.kind === 'reps').reduce((a, e) => ({ ...a, ok: a.ok + e.caught, all: a.all + e.total }), { source: '', person, ok: 0, all: 0 }));
    const right = each.map(({ person, s }) => ({ source: '', person, ok: s.falseAlarms.of - s.falseAlarms.reps, all: s.falseAlarms.of }));
    return [['做錯的，有抓到', caught], ['做對的，沒被說錯', right]].flatMap(([name, list]) => {
        const t = sum(list);
        return t.all ? ['- 合計' + name + '：' + t.ok + '／' + t.all + ' 下（' + percentText(t.ok / t.all) + '，95% 範圍 ' + spanText(spanOf(list)) + '）'] : [];
    });
}

// AI 第一次考（12/28）：這些人它都沒看過，而且是真的做錯，不是改出來的（docs/score.md）。做對的要說做對、做錯的要說得出是哪一種
function aiLines(measured) {
    const reps = measured.map(d => ({ d, ai: aiJudgeFeatures(d.workout, d.features, d.family)?.label, rules: rulePrediction(d) })).filter(x => x.ai);
    const cell = (list, key) => {
        const people = [...new Set(list.map(x => x.d.subject))].map(person => { const mine = list.filter(x => x.d.subject === person); return { source: '', person, ok: mine.filter(x => x[key] === x.d.condition).length, all: mine.length }; });
        const t = sum(people);
        return t.ok + '／' + t.all + '（' + percentText(t.ok / t.all) + '，95% 範圍 ' + spanText(spanOf(people)) + '）';
    };
    return [['全部', reps], ['故意做錯的', reps.filter(x => x.d.condition !== 'good')]].flatMap(([name, list]) => (list.length ? ['- AI 第一次考，' + name + '：' + cell(list, 'ai') + '；規則 ' + cell(list, 'rules')] : []));
}

// 全部的結果 → Markdown（一行一行）
export function reportText({ rows, ratings, bad, surveys = [] }) {
    const out = ['# 錄影日的結果（' + rows.length + ' 組、' + ratings.length + ' 份專家評分、' + surveys.length + ' 份問卷；`node tools/exam-report.mjs` 印的）', ''];
    const measured = rows.filter(r => !r.redo).flatMap(r => r.measured || []);
    const basic = summarizeReport(rows), trial = trialSummary(rows), experts = expertReport(ratings, rows), places = placeTables(rows);

    out.push('## 提示有沒有用（報告表 5-5、素材表 5）', '');
    if (trial.people.length) out.push(...trialLines(trial)); else out.push('沒有「提示有沒有用」的錄製檔。');
    if (experts && experts.trial.used.length) out.push('', '照專家看的（同一張表，幾下、對還是錯都照專家的，對錯看過半數）：', '', ...trialLines(experts.trial));

    out.push('', '## 網站和專家看法一不一樣（報告表 5-6、素材表 7）', '');
    if (experts && experts.site.n) {
        const pairs = experts.between.filter(b => b.n);
        out.push(...table(['誰和誰', '比了幾下', '看法一樣', '一致程度（kappa）'], [
            ['網站和專家' + (experts.raters.length > 1 ? '（過半數）' : ''), String(experts.site.n), percentText(experts.site.same), kappaText(experts.site.kappa)],
            ['專家彼此' + (pairs.length > 1 ? '（兩兩比）' : ''), span(pairs.map(b => b.n), String), span(pairs.map(b => b.same), percentText), span(pairs.map(b => b.kappa).filter(Number.isFinite), kappaText)]
        ]), '', '- 專家 ' + experts.raters.length + ' 位：' + experts.raters.join('、'),
            ...(experts.missed || experts.extra ? ['- 不在上面的比例裡：專家看到、網站沒數到的 ' + experts.missed + ' 下；網站數到、專家沒按的 ' + experts.extra + ' 下'] : ['- 專家看到的每一下，網站都數到了']), ...experts.missing.map(m => '- 沒有算進來：' + m));
    } else out.push(ratings.length ? '評分檔和錄製檔對不起來。' : '沒有專家的評分檔。');

    if (experts && experts.site.n) out.push('- 換一批人，網站和專家看法一樣的 95% 範圍：' + spanText(spanOf(experts.reps.filter(x => x.panel !== null && x.clear).map(x => ({ source: '', person: x.subject, ok: x.site === x.panel ? 1 : 0, all: 1 })))) + '（照人重抽；人少，只是大概）');

    out.push('', '## 手機怎麼擺（報告 5.8 節、素材表 6）', '');
    if (!places.length) out.push('沒有「手機怎麼擺」的錄製檔。');
    for (const t of places) {
        out.push('**' + WORKOUTS[t.workout].name + '**（受測者 ' + t.people.join('、') + '）：' + placeLine(t, percentText) + '。', '',
            ...table(['方向', ...t.lines[0].cells.map(c => metres(c.cm) + ' 公尺')], t.lines.map(l => [l.name, ...l.cells.map(c => placeCell(c) + '（論文 ' + percentText(c.paperOk / 100) + '）')])), '');
    }

    out.push('', '## 做對、故意做錯的組（報告 5.7 節）', '');
    if (basic.sets) {
        const f = basic.falseAlarms;
        out.push('- ' + basic.people.length + ' 位、' + basic.sets + ' 組；次數剛好的 ' + basic.count.ok + '／' + basic.count.total + ' 組',
            ...basic.errors.map(e => '- ' + WORKOUTS[e.workout].name + '「' + e.name + '」：抓到 ' + e.caught + '／' + e.total + (e.kind === 'hold' ? ' 組' : ' 下') + '（' + percentText(e.caught / e.total) + '）'),
            '- 做對的被說錯：' + f.reps + '／' + f.of + ' 下' + (f.holdSets ? '，棒式 ' + f.holds + '／' + f.holdSets + ' 組' : ''), ...basicSpans(rows, basic.people), ...aiLines(measured), '');
        for (const t of ruleTables(rows)) {
            out.push('老師的四個指標（' + FAMILY_NAME[t.family] + ' 錄的）：', '', ...table(['動作', '精確率', '召回率', '準確率', 'F1', '抓到', '漏掉', '誤報', '沒事'], t.lines.map(l => [l.label,
                percentText(l.precision), percentText(l.recall), percentText(l.accuracy), percentText(l.f1), ...['tp', 'fn', 'fp', 'tn'].map(k => String(l.counts[k]))])), '');
        }
        const plank = plankLines(measured);
        if (plank.length) out.push('**棒式的門檻要不要調**（docs/january-plan.md 錄影前寫好的規則）', '', ...plank, '');
    } else out.push('沒有「做對、故意做錯」的錄製檔。');

    const tired = tiredText(tiredSummary(rows));
    out.push('', '## 做到累，看得出來嗎（報告 5.7 節、素材表 9）', '', ...(tired ? [tired.head + '。', '', ...tired.lines.map(l => '- ' + l)] : ['沒有「做到累」的錄製檔。']));

    const poll = surveySummary(surveys);
    out.push('', '## 好不好用（報告表 5-8、素材表 8）', '');
    if (poll) {
        const one = v => (v === null ? '—' : String(Math.round(v * 10) / 10));
        out.push(...table(['填問卷的人', 'SUS 平均', '標準差', '最低～最高', '不用人幫忙就做完', '知道先改哪裡', '做 ' + TRY_REPS + ' 下剛好數到 ' + TRY_REPS], [[poll.n + ' 人', one(poll.mean) + ' 分', one(poll.sd),
            one(poll.low) + '～' + one(poll.high), poll.self + '／' + poll.n, poll.knows + '／' + poll.n, poll.squats ? poll.exact + '／' + poll.squats + ' 支手機' : '—']]), '', ...surveyLines(poll).map(l => '- ' + l),
            ...(poll.n > 1 ? ['- 換一批人，SUS 平均的 95% 範圍：' + scoreSpan(surveys) + ' 分（照人重抽；人少，只是大概）'] : []),
            ...(poll.notes.length ? ['', '大家寫的意見（挑幾個寫進報告，不要寫名字）：', '', ...poll.notes.map(n => '- ' + n)] : []));
    } else out.push('沒有問卷。把 LINE 收到的結果貼成一個 .txt 檔放進同一個資料夾。');

    out.push('', '## 簡報「用了之後，人會不會變好？」那一頁', '');
    const [coached, control] = trial.groups, squat = places.find(t => t.workout === 'squat');
    out.push('- 人數：' + trial.used.length + ' 位', '- 第 3 組的大腿比第 1 組低了：' + (coached.lower === null ? '—' : degrees(coached.lower)) + '；對照的人：' + (control.lower === null ? '—' : degrees(control.lower)),
        '- 做對的比例多了：' + percentText(coached.change) + '；對照的人：' + percentText(control.change),
        '- 12 種擺法裡，數對的有：' + (squat ? squat.lines.flatMap(l => l.cells).filter(c => c.sets && c.ok === c.sets).length + ' 種（深蹲' + (squat.kinds < 12 ? '，只錄了 ' + squat.kinds + ' 種' : '') + '）' : '—'),
        '- 網站和專家：' + (experts && experts.site.n ? percentText(experts.site.same) : '—') + '；專家彼此：' + (experts ? span(experts.between.filter(b => b.n).map(b => b.same), percentText) : '—'));

    const redo = rows.filter(r => r.redo).length, lack = missingLines(rows);
    out.push('', '## 要注意的', '', ...(redo ? ['- 重錄過 ' + redo + ' 組，只算最後一次'] : []), ...lack.map(l => '- 還沒錄到：' + l), ...bad.map(b => '- 沒有讀到：' + b),
        ...(!redo && !lack.length && !bad.length ? ['- 沒有：都錄到、都讀到了'] : []));
    return out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

export async function main(args) {
    const at = args.indexOf('--out'), out = at >= 0 ? args[at + 1] : null, dir = args.filter((a, i) => at < 0 || (i !== at && i !== at + 1))[0];
    if (!dir || (at >= 0 && !out)) throw new Error('用法：node tools/exam-report.mjs 資料夾 [--out 結果.md]');
    const { files, bad } = await readFolder(dir);
    const r = await analyzeFiles(files), text = reportText({ ...r, bad: [...bad, ...r.bad] });
    if (out) await writeFile(out, text);
    return text;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    main(process.argv.slice(2)).then(t => process.stdout.write(t), err => { console.error(err.message); process.exitCode = 1; });
}
