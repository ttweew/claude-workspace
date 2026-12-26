// 只看幾組：打開 AI 全自動從頭放一次。node sub.mjs <專案> <模型.json> <檔名的規則>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [, , W, MODEL, RE] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js'), { ActivityMeter } = await imp('js/analysis/activity.js');
const model = JSON.parse(readFileSync(MODEL, 'utf8')), out = [];
for (const d of ['rec', 'rec2']) for (const f of readdirSync(`${S}/datasets/mmfit/${d}`).filter(f => new RegExp(RE).test(f)).sort()) {
  const p = parseRecording(readFileSync(`${S}/datasets/mmfit/${d}/${f}`, 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), seg = new AutoSegmenter(); seg.meter = new ActivityMeter(model); let first = null;
  for (const x of p.frames) { seg.update(pipe.process(x.raw, x.t, w, h), x.t); if (!first && seg.current && seg.current !== 'free') first = seg.current + '@' + (x.t / 1000).toFixed(1); }
  const want = f.includes('squat') ? 'squat' : f.includes('lunge') ? 'lunge' : 'pushup', n = seg.done().filter(q => q.workout === want).reduce((s, q) => s + q.items.length, 0); out.push(f.replace('.json', '').replace(/_(squats|lunges|pushups)/, m => m[1]) + '=' + n + (first ? '' : '(沒開始)')); }
console.log(out.join(' '));
