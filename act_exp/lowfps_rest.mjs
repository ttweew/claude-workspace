// 組間休息、起身趴下：慢的手機會不會多數伏地挺身。node lowfps_rest.mjs <專案> <fps> [A|B]
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', dir = S + '/datasets/mmfit_rest/rec';
const [, , W, F, SIDE = 'A'] = process.argv, fps = +F, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647; let n = 0, extra = 0, segs = 0; const who = [];
for (const f of readdirSync(dir).sort()) {
    const m = /^((w\d\d)_(pushups|squats)_(\w+)_\d+)_([AB])\.json$/.exec(f), c = m && clips.get(m[1]); if (!c || m[5] !== SIDE || m[3] !== 'pushups') continue;
    const p = parseRecording(readFileSync(join(dir, f), 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker('pushup'); let next = -1, k = 0;
    for (const fr of p.frames) { if (fps < 30) { if (fr.t < next) continue; next = fr.t + 1000 / fps * (0.7 + 0.6 * rnd()) - 5; } t.update(pipe.process(fr.raw, fr.t, p.meta.videoWidth, p.meta.videoHeight), fr.t); }
    n++; const span = c.rest || c.span || null; k = t.items.filter(x => { const at = c.a + (x.bottom ?? x.end) /* 秒 */; return !span || (at >= span[0] && at <= span[1]); }).length;
    extra += k; if (k) { segs++; who.push(m[1] + ':' + k); }
}
console.log(W.split('/').pop(), 'fps', fps, SIDE, '休息', n, '段，多數', extra, '下，在', segs, '段', who.slice(0, 8).join(' '));
