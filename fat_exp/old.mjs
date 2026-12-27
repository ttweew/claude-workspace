// 以前的版本（wt_low）：每一組的跡象、運動中提醒（正面數的那一下不提醒）。node old.mjs <舊專案> <骨架資料夾> <動作> [A|B]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A'] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), F = await imp('js/analysis/fatigue.js'), { repSeries } = await imp('js/analysis/rep-series.js');
const WORK = { pushups: 'pushup', squats: 'squat', lunges: 'lunge' }[KEY], re = new RegExp('^(w\\d\\d)_' + KEY + '_(\\d+)_' + SIDE + '\\.json$'), seen = {}; let can = 0, flagged = [], early = [];
const files = (await readdir(REC)).map(n => [n, re.exec(n)]).filter(x => x[1]).map(([n, m]) => ({ n, who: m[1], at: +m[2] })).sort((a, b) => a.who.localeCompare(b.who) || a.at - b.at);
for (const f of files) {
    const p = parseRecording(await readFile(join(REC, f.n), 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(WORK), w = new F.FatigueWatch(); pipe.nearByFacing = SIDE === 'B'; let k = 0, at = 0;
    for (const fr of p.frames) { tr.update(pipe.process(fr.raw, fr.t, m.videoWidth, m.videoHeight), fr.t); if (tr.items.length > k) { k = tr.items.length; if (!at && !tr.items[k - 1].front && !tr.items[k - 1].errors.length && w.check(WORK, tr.items)) at = k; } }
    const set = (seen[f.who] = (seen[f.who] || 0) + 1), r = F.fatigueOf(repSeries(WORK, tr.items)); if (r && r.enough) { can++; if (r.signs.length) flagged.push(f.who + '#' + set + ' ' + r.signs.map(s => s.text).join('、')); } if (at) early.push(f.who + '#' + set + '@' + at);
}
console.log(KEY, SIDE, '比得出來', can + '/' + files.length, '說累', flagged.length, flagged.join(' | '), '｜運動中提醒', early.join(' '));
