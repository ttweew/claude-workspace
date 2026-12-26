// REHAB24-6：打開「AI 全自動」，每一組從頭放一次：會不會自己開始數弓箭步（或深蹲）、數到幾下；一段一段看猜什麼
// node auto24.mjs <專案> <動作編號> <odd|even|all> [模型.json]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24';
const [, , W, EX, WHO, MODEL] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), LABEL = { 3: 'pushup', 5: 'lunge', 6: 'squat' }[EX];
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js'), { ActivityMeter } = await imp('js/analysis/activity.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const model = MODEL ? JSON.parse(readFileSync(MODEL, 'utf8')) : null, sets = JSON.parse(readFileSync(D + '/sets.json', 'utf8')).filter(s => s.exercise === +EX && (WHO === 'all' || (s.person % 2 ? 'odd' : 'even') === WHO) && existsSync(D + '/rec/' + s.name + '.json'));
const by = {};
for (const s of sets) {
  const p = parseRecording(readFileSync(D + '/rec/' + s.name + '.json', 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), seg = new AutoSegmenter(), m = model ? new ActivityMeter(model) : new ActivityMeter(), hand = LABEL ? new WorkoutTracker(LABEL) : null;
  if (model) seg.meter = new ActivityMeter(model);
  const b = by[s.view] ??= { sets: 0, started: 0, first: {}, reps: 0, auto: 0, hand: 0, other: 0, n: 0, g: {} }, from = (s.reps[0].first - s.from) / 30, to = (s.reps.at(-1).last - s.from) / 30; let first = null;
  for (const f of p.frames) { const r = pipe.process(f.raw, f.t, w, h); hand?.update(r, f.t); seg.update(r, f.t); if (!first && seg.current && seg.current !== 'free') first = seg.current; const g = m.update(r, f.t), t = f.t / 1000; if (g && t - 3 >= from - 0.25 && t <= to + 0.25) { b.n++; const k = g.confidence >= 0.6 ? g.label : '?'; b.g[k] = (b.g[k] || 0) + 1; } }
  const parts = seg.done(); b.sets++; b.started += first === LABEL; b.first[first || '沒開始'] = (b.first[first || '沒開始'] || 0) + 1; b.reps += s.reps.length; b.hand += hand ? hand.items.length : 0;
  for (const q of parts) if (q.workout === LABEL) b.auto += q.items.length; else if (q.workout !== 'plank') b.other += q.items.length;
}
for (const [v, b] of Object.entries(by)) console.log(v.padEnd(6), `${b.sets} 組，先認成 ${JSON.stringify(b.first)}；標註 ${b.reps} 下，自動 ${b.auto}、自己選 ${b.hand}、算到別的動作 ${b.other}；每段：` + Object.entries(b.g).sort((x, y) => y[1] - x[1]).map(([k, n]) => k + ' ' + Math.round(n / b.n * 100) + '%').join(' '));
