// 一格一格看：手肘、肩膀高度、有沒有在往下。node trace.mjs <專案> <檔名> <從幾秒> <到幾秒> [每幾格印一次]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24', [, , W, NAME, A, Z, EVERY = 3] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { leaning } = await imp('js/analysis/incline.js');
const p = parseRecording(readFileSync(D + '/rec/' + NAME + '.json', 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), tr = new WorkoutTracker('pushup'); let i = 0, before = 0;
for (const f of p.frames) {
  const pose = pipe.process(f.raw, f.t, w, h), out = tr.update(pose, f.t), c = tr.counter, t = f.t / 1000; i++;
  const more = tr.items.length > before; before = tr.items.length;
  if (t < +A || t > +Z || (!more && i % +EVERY)) continue;
  const side = c.current?.side ?? '-', x = c.front.track.at(-1);
  console.log(t.toFixed(2), '肘', out?.value == null ? '--' : Math.round(out.value), 'state', c.state, 'soft', c.soft ? 1 : 0, 'cur', c.current ? (c.current.reachedDown ? '下' : '開始') : '-', side, '｜高', x ? x.height.toFixed(3) : '-', '比', c.front.fullHeight() ? (x.height / c.front.fullHeight()).toFixed(2) : '-', c.front.low ? 'low' : '', x?.floor ? '撐' : '', pose && leaning(pose.landmarks, w / h) ? '斜' : '', more ? '★數了 ' + JSON.stringify(tr.items.at(-1)).slice(0, 160) : '');
}
