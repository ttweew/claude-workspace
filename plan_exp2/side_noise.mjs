// 側面拍的真人：一組裡每一下的大腿差幾度（Mendeley 25 人做對的深蹲、REHAB24-6 的側面深蹲）：和正面換算來的 2° 比
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', W = S + 'wt_power/';
const { parseRecording, analyzeRecording } = await import(W + 'js/data/replay-core.js');
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, sd = l => Math.sqrt(l.reduce((a, b) => a + (b - mean(l)) ** 2, 0) / (l.length - 1));
const dir = S + 'datasets/mendeley/rec';
for (const kind of ['good', 'bad']) for (const ai of ['A', 'B']) { const rows = [];
    for (const name of (await readdir(dir)).sort()) { const m = new RegExp('^subject_(\\d+)_squat_' + kind + '_side_' + ai + '\\.json$').exec(name); if (!m) continue;
        const rec = parseRecording(await readFile(join(dir, name), 'utf8')), r = await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout: 'squat' });
        const l = r.reps.filter(x => !x.front).map(x => x.level).filter(Number.isFinite); if (l.length >= 4) rows.push({ who: m[1], n: l.length, mean: mean(l), sd: sd(l), half: mean(l.slice(-Math.floor(l.length / 2))) - mean(l.slice(0, Math.floor(l.length / 2))) }); }
    const s = rows.map(r => r.sd).sort((a, b) => a - b);
    console.log(kind, ai, rows.length + ' 人', '一組裡每一下差：中間值', s[Math.floor(s.length / 2)].toFixed(1), '平均', mean(s).toFixed(1), '最大', s.at(-1).toFixed(1), '｜每個人平均離水平', mean(rows.map(r => r.mean)).toFixed(1), '人和人差', sd(rows.map(r => r.mean)).toFixed(1), '｜後半－前半 平均', mean(rows.map(r => r.half)).toFixed(1), '差', sd(rows.map(r => r.half)).toFixed(1)); }
