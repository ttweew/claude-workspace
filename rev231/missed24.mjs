// 沒看過的考題（REHAB24-6，只拿來考一次，不拿來調）：真的在做的、做別的動作時選了深蹲／弓箭步／伏地挺身，「太淺，沒有算」說幾次
import { readFile } from 'node:fs/promises';
const root = process.argv[2], D = process.argv[3];
const { parseRecording } = await import(root + '/js/data/replay-core.js');
const { PosePipeline } = await import(root + '/js/skeleton/pipeline.js');
const { WorkoutTracker } = await import(root + '/js/analysis/tracker.js');
const NAME = { 1: '手臂側抬', 2: '手臂上舉', 3: '撐桌伏地挺身', 4: '腿側抬', 5: '弓箭步', 6: '深蹲' };
const sets = JSON.parse(await readFile(D + '/sets.json', 'utf8')), table = new Map();
for (const s of sets) {
    const p = parseRecording(await readFile(D + '/rec/' + s.name + '.json', 'utf8'));
    for (const workout of ['squat', 'lunge', 'pushup']) {
        const pipe = new PosePipeline(), t = new WorkoutTracker(workout); let missed = 0;
        for (const fr of p.frames) { const r = t.update(pipe.process(fr.raw, fr.t, p.meta.videoWidth, p.meta.videoHeight), fr.t); if (r.count && r.count.missed) missed++; }
        const k = NAME[s.exercise] + '｜選 ' + workout, v = table.get(k) || { sets: 0, truth: 0, reps: 0, missed: 0, min: 0, who: [] };
        v.sets++; v.truth += s.reps.length; v.reps += t.items.length; v.missed += missed; v.min += (p.frames.at(-1).t - p.frames[0].t) / 60000; if (missed) v.who.push(s.name + ' ' + missed + '（' + s.view + '，數到 ' + t.items.length + '／' + s.reps.length + '）');
        table.set(k, v);
    }
}
for (const [k, v] of [...table].sort()) console.log(k, v.sets + ' 組 ' + v.min.toFixed(0) + ' 分鐘，標 ' + v.truth + ' 下、數到 ' + v.reps + '，太淺沒算 ' + v.missed, v.who.slice(0, 6).join('；'));
