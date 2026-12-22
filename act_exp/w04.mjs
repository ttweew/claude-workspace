// 看某一組伏地挺身在某個速度下，每一下的時間和高度：node w04.mjs <專案> <fps> <檔名開頭>
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', dir = S + '/datasets/mmfit/rec';
const [, , W, F, NAME] = process.argv, fps = +F, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { PressCounter } = await imp('js/analysis/press-count.js');
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
for (const f of readdirSync(dir).filter(f => f.startsWith(NAME) && f.endsWith('_A.json')).sort()) {
    const j = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (fps < 30) { let next = -1; j.frames = j.frames.filter(fr => { if (fr.t < next) return false; next = fr.t + 1000 / fps * (0.7 + 0.6 * rnd()) - 5; return true; }); }
    const rec = parseRecording(JSON.stringify(j)), w = j.meta.videoWidth, h = j.meta.videoHeight, r = await analyzeRecording(rec, w, h, { workout: 'pushup' });
    console.log(f, fps, r.reps.length, r.reps.map(x => (+x.start).toFixed(1) + '-' + (+x.end).toFixed(1) + (x.front ? 'F' : 'S')).join(' '));
    if (process.env.LINE) { const pipe = new PosePipeline(), pc = new PressCounter(); let s = ''; for (const fr of parseRecording(JSON.stringify(j)).frames) { const p = pipe.process(fr.raw, fr.t, w, h), o = pc.update(p && p.landmarks, fr.t, w / h); const last = pc.track.at(-1); s += (fr.t / 1000).toFixed(1) + ':' + (last ? last.height.toFixed(3) + (last.floor ? '' : 'x') : '-') + (o.ratio === null ? '?' : '') + (o.rep ? '★' : '') + ' '; if (fr.t > +process.env.LINE * 1000) break; } console.log(s); }
}
