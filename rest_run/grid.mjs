// 一次跑完很多組門檻：每個錄製檔只算一次骨架，每組門檻各用一個計次器（和網站一樣：個人校正、正面也數）
// 用法：node grid.mjs <squat|pushup> <輸出.json> <錄製檔…>；輸出 { 檔名: { 門檻名: [[start,end,min,front]…], hip, view, found } }
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
const repo = process.env.REPO || '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/rest_run/site';
const imp = p => import(pathToFileURL(repo + '/' + p).href);
const { parseRecording, needsFrameSize } = await imp('js/data/replay-core.js');
const { PosePipeline } = await imp('js/skeleton/pipeline.js');
const { keyOfFile, seesOcclusion } = await imp('js/ai/models.js');
const { WORKOUTS } = await imp('js/analysis/workouts.js');
const { Calibrator, personalThresholds } = await imp('js/analysis/calibrate.js');
const { hipHeights, hipCount, HIP_RULES } = await imp('tools/hip-count.mjs').then(async m => ({ ...m, HIP_RULES: m.HIP_RULES || (await imp('js/analysis/front-count.js')).HIP_RULES }));
const [workout, out, ...files] = process.argv.slice(2);
const GRID = workout === 'squat'
    ? [[160, 140, 800], [155, 140, 800], [150, 140, 800], [150, 135, 800], [150, 135, 700], [150, 135, 600], [150, 135, 500], [150, 130, 800], [145, 130, 800], [145, 130, 600]].map(([up, down, shallowMs]) => ({ name: up + '/' + down + '/' + shallowMs, up, down, shallowMs }))
    : [[150, 120, 500], [145, 120, 500], [140, 120, 500], [140, 120, 400], [140, 120, 300], [140, 115, 500], [135, 115, 500], [135, 115, 400], [130, 110, 400]].map(([up, down, minRepMs]) => ({ name: up + '/' + down + '/' + minRepMs, up, down, minRepMs }));
const res = {};
for (const f of files) {
    let parsed;
    try { parsed = parseRecording(readFileSync(f, 'utf8')); } catch { console.log('讀不到 ' + f); continue; }
    const meta = parsed.meta;
    if (meta.workout !== workout || needsFrameSize(meta)) { console.log('跳過 ' + basename(f)); continue; }
    const pipeline = new PosePipeline();
    pipeline.nearByFacing = !seesOcclusion(keyOfFile(meta.model));
    const cal = workout === 'squat' ? new Calibrator() : null;
    const counters = GRID.map(g => {
        const c = WORKOUTS[workout].create();
        Object.assign(c.config, g);
        return c;
    });
    const apply = b => counters.forEach((c, i) => Object.assign(c.config, personalThresholds({ up: GRID[i].up, down: GRID[i].down }, b)));
    if (cal && meta.calibration && Number.isFinite(meta.calibration.knee)) { cal.baseline = { knee: meta.calibration.knee, tilt: meta.calibration.tilt }; apply(cal.baseline); }
    const views = {}; let found = 0;
    for (const fr of parsed.frames) {
        const p = pipeline.process(fr.raw, fr.t, meta.videoWidth, meta.videoHeight);
        if (p) { found++; const v = p.view && p.view.view; views[v] = (views[v] || 0) + 1; }
        if (cal) { const b = cal.update(p, fr.t); if (b) apply(b); }
        for (const c of counters) c.update(p, fr.t);
    }
    const t0 = parsed.frames.length ? parsed.frames[0].t / 1000 : 0;
    const r = { n: parsed.frames.length, found: found / Math.max(1, parsed.frames.length), t0, dur: parsed.frames.length ? parsed.frames[parsed.frames.length - 1].t / 1000 - t0 : 0,
        view: Object.entries(views).filter(([k]) => k !== 'null').sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
        knee: cal && cal.baseline ? cal.baseline.knee : null, reps: {} };
    if (HIP_RULES && HIP_RULES[workout]) r.hip = hipCount(hipHeights(parsed.frames), HIP_RULES[workout]);
    counters.forEach((c, i) => { r.reps[GRID[i].name] = c.reps.map(x => [+x.start.toFixed(2), +x.end.toFixed(2), x.min === null ? null : Math.round(x.min), x.front ? 1 : 0]); });
    res[basename(f, '.json')] = r;
}
writeFileSync(out, JSON.stringify({ grid: GRID.map(g => g.name), res }));
console.log(workout, Object.keys(res).length, 'recordings');
