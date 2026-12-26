// 短的：一格一格看手肘（計次用的那個角度）、肩膀高度、斜不斜、有沒有站位提示。node trace2.mjs <專案> <檔名> <從幾秒> <到幾秒> [每幾格印一次]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24', [, , W, NAME, A, Z, EVERY = 3] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { leaning } = await imp('js/analysis/incline.js'), { clearerAngle } = await imp('js/analysis/reps.js').catch(() => ({}));
const { P } = await imp('js/skeleton/landmarks.js');
const p = parseRecording(readFileSync(D + '/rec/' + NAME + '.json', 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), tr = new WorkoutTracker('pushup'); let i = 0, before = 0;
const el = (pose, s) => { if (!pose) return '--'; const L = pose.landmarks, a = L[P[s + '_SHOULDER']], b = L[P[s + '_ELBOW']], c = L[P[s + '_WRIST']], v = Math.min(a.visibility, b.visibility, c.visibility); const A = Math.atan2((a.y - b.y) * h, (a.x - b.x) * w) - Math.atan2((c.y - b.y) * h, (c.x - b.x) * w); let d = Math.abs(A * 180 / Math.PI); if (d > 180) d = 360 - d; return Math.round(d) + (v >= 0.65 ? '' : '?'); };
let last = null;
for (const f of p.frames) {
  const pose = pipe.process(f.raw, f.t, w, h), c = tr.counter, t = f.t / 1000; const real = c.update.bind(c); let got; c.update = (...a) => (got = real(...a)); tr.update(pose, f.t); delete c.update; i++;
  const more = tr.items.length > before; before = tr.items.length;
  if (t < +A || t > +Z || (!more && i % +EVERY)) continue;
  const x = c.front.track.at(-1), H = c.front.fullHeight();
  console.log(t.toFixed(2), '左', el(pose, 'LEFT'), '右', el(pose, 'RIGHT'), '用', got?.value == null ? '--' : Math.round(got.value), c.state, c.soft ? 'soft' : '', c.current ? (c.current.reachedDown ? '到底' : '開始') : '', '｜比', H && x ? (x.height / H).toFixed(2) : '-', c.front.low ? 'low' : '', x?.floor ? '撐' : '', pose && leaning(pose.landmarks, w / h) ? '斜' : '', got?.off ? 'off' : '', got?.prompt ? '「' + String(got.prompt).slice(0, 14) + '」' : '', more ? '★數了 ' + tr.items.at(-1).depth + ' ' + (tr.items.at(-1).min == null ? '' : Math.round(tr.items.at(-1).min)) + (tr.items.at(-1).front ? ' 只數' : '') : '');
}
