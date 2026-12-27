import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [, , W, F, M, LAB] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { ActivityMeter, ActivityDisplay } = await imp('js/analysis/activity.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const p = parseRecording(readFileSync(F, 'utf8')), pipe = new PosePipeline(), m = new ActivityMeter(JSON.parse(readFileSync(M, 'utf8'))), d = new ActivityDisplay(), hand = new WorkoutTracker(LAB);
let line = [], was = 0;
for (const f of p.frames) { const r = pipe.process(f.raw, f.t, p.meta.videoWidth, p.meta.videoHeight); hand.update(r, f.t); const g = m.update(r, f.t), s = d.update(g); if (g !== undefined) line.push(`${(f.t / 1000).toFixed(1)}:${g ? g.label + Math.round(g.confidence * 100) : '-'}→${s ? s.label ?? '?' : '-'}`); if (hand.items.length !== was) { was = hand.items.length; const it = hand.items.at(-1); line.push(`  [第 ${was} 下 ${(it.start / 1000).toFixed(1)}～${(it.end / 1000).toFixed(1)}]`); } }
console.log(line.join(' '));
