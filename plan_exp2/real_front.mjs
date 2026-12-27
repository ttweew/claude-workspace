// MM-Fit 的深蹲全部是正面拍，看不到大腿；用屁股降到站直的幾成（minRatio）換成大腿離水平幾度：大腿、小腿一樣長，小腿往前傾 s 度
//   h＝0.5·cos s＋0.5·sin θ。同一個人三組用同一個 s，所以組和組差多少（要看的）幾乎不受 s 影響
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', W = S + 'wt_power/';
const { parseRecording, analyzeRecording } = await import(W + 'js/data/replay-core.js');
const all = [];
for (const dir of [S + 'datasets/mmfit/rec', S + 'datasets/mmfit/rec2']) for (const name of (await readdir(dir)).sort()) {
    const m = /^(w\d{2})_squats_(\d{1,7})_A\.json$/.exec(name);
    if (!m) continue;
    const rec = parseRecording(await readFile(join(dir, name), 'utf8'));
    const r = await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout: 'squat' });
    all.push({ who: m[1], start: +m[2], ratios: r.reps.map(x => x.minRatio).filter(Number.isFinite) });
}
process.stdout.write(JSON.stringify(all));
