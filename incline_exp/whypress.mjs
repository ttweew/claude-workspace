// 肩膀那邊：每一次「回來了」為什麼沒算。node whypress.mjs <專案> <檔名> [從] [到]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24', [, , W, NAME, A = 0, Z = 999] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), M = await imp('js/analysis/press-count.js');
const p = parseRecording(readFileSync(D + '/rec/' + NAME + '.json', 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), c = new M.PressCounter(); let low = null, topH = null;
for (const f of p.frames) { const pose = pipe.process(f.raw, f.t, w, h), had = c.low, top = c.top?.h, out = c.update(pose ? pose.landmarks : null, f.t, w / h), t = f.t / 1000;
  if (had && !c.low && t >= +A && t <= +Z) { const part = c.track.filter(x => x.t >= had.start), r = k => Math.max(...part.map(x => x[k])) - Math.min(...part.map(x => x[k])), H = c.fullHeight();
    console.log(t.toFixed(2), out.rep ? '★算' : '沒算', '秒', ((f.t - had.start) / 1000).toFixed(2), '頂', (top / H).toFixed(2), '底', (had.h / H).toFixed(2), '回', (part.at(-1).height / H).toFixed(2), '手／肩動', (r('wrist') / r('shoulder')).toFixed(2), '斜的格子', part.filter(x => x.lean).length + '/' + part.length, 'onFloor', M.onFloor(part, H)); } }
