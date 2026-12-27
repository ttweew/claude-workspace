// 面對手機蹲太淺：另外開一個門檻比較低的 FrontCounter，它數到、網站沒數到的就是「太淺」。先看會不會亂說
import { readdir, readFile } from 'node:fs/promises';
const [root, dir, pattern, workout] = process.argv.slice(2);
const { parseRecording } = await import(root + '/js/data/replay-core.js');
const { PosePipeline } = await import(root + '/js/skeleton/pipeline.js');
const { WorkoutTracker } = await import(root + '/js/analysis/tracker.js');
const { FrontCounter, HIP_RULES } = await import(root + '/js/analysis/front-count.js');
const { seesOcclusion, keyOfFile } = await import(root + '/js/ai/models.js');
const DROPS = [0.07, 0.09, 0.11, 0.13], sum = DROPS.map(() => ({ hits: 0, sets: 0, list: [] })); let files = 0, sec = 0, reps = 0, frontMs = 0;
for (const f of (await readdir(dir)).filter(f => new RegExp(pattern).test(f)).sort()) {
    const p = parseRecording(await readFile(dir + '/' + f, 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker(workout), low = DROPS.map(drop => new FrontCounter({ ...HIP_RULES[workout], drop })), dips = DROPS.map(() => []);
    pipe.nearByFacing = !seesOcclusion(keyOfFile(p.meta.model));
    const views = []; let last = null;
    for (const fr of p.frames) {
        const pose = pipe.process(fr.raw, fr.t, p.meta.videoWidth, p.meta.videoHeight);
        t.update(pose, fr.t);
        const v = pose && pose.view ? pose.view.view : null; if (v) views.push([fr.t, v === 'front']); if (v === 'front' && last !== null) frontMs += Math.min(200, fr.t - last); last = fr.t;
        low.forEach((c, k) => { const r = c.update(pose ? pose.landmarks : null, fr.t, p.meta.videoWidth / p.meta.videoHeight).rep; if (r) dips[k].push(r); });
    }
    files++; reps += t.items.length; sec += (p.frames.at(-1).t - p.frames[0].t) / 1000;
    dips.forEach((list, k) => {
        const extra = list.filter(d => { const own = views.filter(([x]) => x >= d.start && x <= d.end), front = own.filter(([, y]) => y).length; return 1 - d.minRatio < 0.16 && front * 2 > own.length && !t.items.some(r => r.start * 1000 < d.end && r.end * 1000 > d.start); });
        sum[k].hits += extra.length; if (extra.length) { sum[k].sets++; sum[k].list.push(f.replace('.json', '') + ' ' + extra.map(d => Math.round((1 - d.minRatio) * 100) + '%@' + (d.start / 1000).toFixed(0)).join(' ')); }
    });
}
console.log(pattern, workout, files + ' 段、' + (sec / 60).toFixed(0) + ' 分鐘（面對手機 ' + (frontMs / 60000).toFixed(0) + ' 分鐘），數到 ' + reps, DROPS.map((d, k) => '｜' + Math.round(d * 100) + '%：' + sum[k].hits + ' 次、' + sum[k].sets + ' 段').join(' '));
if (process.env.SHOW) sum[Number(process.env.SHOW)].list.slice(0, 8).forEach(x => console.log('   ', x.slice(0, 160)));
