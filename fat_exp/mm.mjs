// 疲勞分析：MM-Fit 真人每一組約 10 下，網站說「可能累了」的有幾組；同一個人同一個動作的第 1、2、3 組比。node mm.mjs <專案> <骨架資料夾> <動作> [A|B] → JSON 一行一組
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A'] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { repSeries } = await imp('js/analysis/rep-series.js'), { fatigueOf } = await imp('js/analysis/fatigue.js');
const WORK = { pushups: 'pushup', squats: 'squat', lunges: 'lunge' }[KEY], re = new RegExp('^(w\\d\\d)_' + KEY + '_(\\d+)_' + SIDE + '\\.json$');
const files = (await readdir(REC)).map(n => [n, re.exec(n)]).filter(x => x[1]).map(([n, m]) => ({ n, who: m[1], at: +m[2] })).sort((a, b) => a.who.localeCompare(b.who) || a.at - b.at);
const seen = {};
for (const f of files) {
    const p = parseRecording(await readFile(join(REC, f.n), 'utf8')), m = p.meta, pipe = new PosePipeline(), tr = new WorkoutTracker(WORK);
    pipe.nearByFacing = SIDE === 'B';
    for (const fr of p.frames) tr.update(pipe.process(fr.raw, fr.t, m.videoWidth, m.videoHeight), fr.t);
    const s = repSeries(WORK, tr.items), fat = fatigueOf(s), set = (seen[f.who] = (seen[f.who] || 0) + 1);
    const reps = s ? s.reps.map(r => ({ s: r.seconds, a: r.angle, up: r.phases ? r.phases.up : null, down: r.phases ? r.phases.down : null, e: r.errors.length, sim: r.similarity, drop: r.drop ?? null })) : [];
    console.log(JSON.stringify({ who: f.who, set, at: f.at, n: tr.items.length, front: tr.items.filter(r => r.front).length, signs: fat && fat.enough ? fat.signs.map(x => x.key) : null, fs: fat?.front?.seconds, bs: fat?.back?.seconds, fa: fat?.front?.angle, ba: fat?.back?.angle, reps }));
}
