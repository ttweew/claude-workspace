// 深蹲（側面、斜側面）：屁股回到上面了、膝蓋卻沒有伸到 150°，又往下蹲：兩下併成一下的有幾次。node merge.mjs <專案> <錄製檔資料夾> <檔名規則> <動作>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const [, , W, DIR, RE, ID = 'squat'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), re = new RegExp(RE), SHOW = +(process.env.SHOW || 0);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
let files = 0, reps = 0, side = 0, merges = 0, sets = 0; const list = [], peaks = [];
for (const f of readdirSync(DIR).sort()) {
    if (!re.test(f)) continue; files++;
    const r = parseRecording(readFileSync(join(DIR, f), 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker(ID), c = t.counter; let fr = null, n = 0; const own = [];
    if (r.meta.model && /yolo/i.test(r.meta.model)) pipe.nearByFacing = true;
    const real = c.front.update.bind(c.front); c.front.update = (...a) => (fr = real(...a));
    let wait = null;
    for (const q of r.frames) {
        const p = pipe.process(q.raw, q.t, r.meta.videoWidth, r.meta.videoHeight), out = t.update(p, q.t).count;
        const v = out.value;
        if (out.rep) wait = null;
        else if (fr && fr.rep && c.current && c.current.reachedDown) wait = { t: q.t, peak: v ?? 0, at: q.t };
        if (wait && v !== null) { if (v > wait.peak) { wait.peak = v; wait.at = q.t; } if (!c.current) wait = null; else if (v < wait.peak - 15) { n++; own.push((wait.at / 1000).toFixed(1) + 's ' + Math.round(wait.peak) + '°'); peaks.push(wait.peak); wait = null; } }
    }
    reps += t.items.length; side += t.items.filter(x => !x.front).length; merges += n; if (n) { sets++; list.push(f + ' 數到 ' + t.items.length + '（側面 ' + t.items.filter(x => !x.front).length + '） 併掉 ' + n + '：' + own.join('、')); }
}
console.log(DIR.split('/').slice(-2).join('/'), RE, '檔', files, '數到', reps, '側面', side, '併掉', merges, '在', sets, '段'); if (peaks.length) console.log('  中間最直幾度', peaks.sort((a, b) => a - b).map(Math.round).join(' ')); if (SHOW) console.log(list.slice(0, SHOW).join('\n'));
