// 真人做完一組在休息（MM-Fit 組間）：下一項已經換過去了，休息時會不會亂數。node real_rest.mjs <專案> <上一項> <下一項> <檔名包含（用逗號）> <第幾份> <共幾份>
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, PREV, NEXT, HAS, K = '0', N = '1'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), DIR = join(W, '../datasets/mmfit_rest/rec');
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { StepStart } = await imp('js/analysis/plan-start.js');
const has = HAS.split(','), files = readdirSync(DIR).filter(f => has.some(x => f.includes(x)) && /_[AB]\.json$/.test(f)).filter((x, i) => i % +N === +K), out = { n: 0, sec: 0, ready: 0, prep: 0, none: 0, list: [] };
for (const f of files) {
    const r = parseRecording(readFileSync(join(DIR, f), 'utf8')), pipe = new PosePipeline(), w = r.meta?.videoWidth || 1280, h = r.meta?.videoHeight || 720, poses = r.frames.map(fr => ({ t: fr.t, p: pipe.process(fr.raw, fr.t, w, h) })); if (!poses.length) continue;
    const go = rule => { const start = new StepStart(PREV, NEXT, poses[0].t), tr = new WorkoutTracker(NEXT); let best = 0; const at = [];
        for (const { t, p } of poses) { const ok = rule === 'none' || (rule === 'prep' ? t - poses[0].t >= 6000 : start.update(p, t)), c = tr.update(ok ? p : null, t).count; if (rule === 'ready' && c.rep && NEXT !== 'plank' && !start.counts(c.rep)) tr.items.pop(); else if (c.rep) at.push(((t - poses[0].t) / 1000).toFixed(0)); if (NEXT === 'plank') best = Math.max(best, c.seconds); } return NEXT === 'plank' ? [best, []] : [tr.items.length, at]; };
    out.n++; out.sec += (poses[poses.length - 1].t - poses[0].t) / 1000; for (const rule of ['ready', 'prep', 'none']) { const [g, at] = go(rule); out[rule] += g; if (rule === 'ready' && g >= 1) out.list.push(f.replace('.json', '') + ':' + (Math.round(g * 10) / 10) + (at.length ? '@' + at.join(',') : '')); }
}
console.log(JSON.stringify(out));
