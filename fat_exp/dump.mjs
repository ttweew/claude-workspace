// 每一組的每一下：開始、到底、結束、角度、屁股（肩膀）往下多少、是不是正面數的。node dump.mjs <專案> <骨架資料夾> <動作> [A|B]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A'] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { repPhases } = await imp('js/analysis/phases.js');
const WORK = { pushups: 'pushup', squats: 'squat', lunges: 'lunge' }[KEY], re = new RegExp('^(w\\d\\d)_' + KEY + '_(\\d+)_' + SIDE + '\\.json$');
const files = (await readdir(REC)).map(n => [n, re.exec(n)]).filter(x => x[1]).map(([n, m]) => ({ n, who: m[1], at: +m[2] })).sort((a, b) => a.who.localeCompare(b.who) || a.at - b.at), seen = {}, r2 = v => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : null);
for (const f of files) {
    const p = parseRecording(await readFile(join(REC, f.n), 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(WORK);
    pipe.nearByFacing = SIDE === 'B';
    for (const fr of p.frames) tr.update(pipe.process(fr.raw, fr.t, m.videoWidth, m.videoHeight), fr.t);
    const set = (seen[f.who] = (seen[f.who] || 0) + 1);
    console.log(JSON.stringify({ who: f.who, set, at: f.at, items: tr.items.map(r => ({ s: r2(r.start), b: r2(r.bottom), e: r2(r.end), a: r2(r.min), lv: r2(r.level), q: r2(r.minRatio), f: !!r.front, ph: r.front ? null : repPhases(r, r.end - r.start), err: r.errors.length, sim: r2(r.similarity) })) }));
}
