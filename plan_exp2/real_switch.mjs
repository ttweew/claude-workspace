// 真人的影片試換動作：node real_switch.mjs <專案> <extra|start|none> <上一項> <下一項> <資料夾> <檔名包含> <第幾份> <共幾份>
//   extra：上一項第 k 下做完就換，人卻多做一下 → 下一項有沒有被算到（弓箭步幾下、棒式幾秒）
//   start：下一項的錄影從頭開始當作剛換過去 → 比平常（從頭就數）少幾下
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, MODE, PREV, NEXT, DIR, HAS, K = '0', N = '1'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { StepStart } = await imp('js/analysis/plan-start.js');
const files = readdirSync(DIR).filter(f => f.includes(HAS) && f.endsWith('.json')).filter((x, i) => i % +N === +K), out = { n: 0, ready: 0, prep: 0, none: 0, list: [], waits: [] };
for (const f of files) {
    const r = parseRecording(readFileSync(join(DIR, f), 'utf8')), pipe = new PosePipeline(), w = r.meta?.videoWidth || 1280, h = r.meta?.videoHeight || 720;
    const poses = r.frames.map(fr => ({ t: fr.t, p: pipe.process(fr.raw, fr.t, w, h) }));
    // 從第 i 格換過去，跑到第 j 格：rule ready（新）、prep（以前等 6 秒）、none（馬上）
    const go = (i, j, rule) => { const start = new StepStart(PREV, NEXT, poses[i].t), tr = new WorkoutTracker(NEXT); let got = 0, opened = null;
        for (let k = i; k < j; k++) { const { t, p } = poses[k], ok = rule === 'none' || (rule === 'prep' ? t - poses[i].t >= 6000 : start.update(p, t)); if (ok && opened === null) opened = t - poses[i].t; const c = tr.update(ok ? p : null, t).count; if (rule === 'ready' && c.rep && NEXT !== 'plank' && !start.counts(c.rep)) { tr.items.pop(); c.reps = tr.items.length; } got = NEXT === 'plank' ? Math.max(got, c.seconds) : c.reps; } return { got, opened }; };
    if (MODE === 'extra') {
        const tr = new WorkoutTracker(PREV); for (const { t, p } of poses) tr.update(p, t); const reps = tr.items;
        for (let k = 0; k + 1 < reps.length; k++) { const i = poses.findIndex(q => q.t >= reps[k].end * 1000), j = poses.findIndex(q => q.t >= reps[k + 1].end * 1000 + 600); if (i < 0 || j < 0) continue; out.n++; for (const rule of ['ready', 'prep', 'none']) { const g = go(i, j, rule).got; out[rule] += NEXT === 'plank' ? g : g > 0 ? 1 : 0; } }
    } else { out.n++; const base = go(0, poses.length, 'none').got, a = go(0, poses.length, 'ready'), b = go(0, poses.length, 'prep').got; out.none += base; out.ready += a.got; out.prep += b; out.waits.push(a.opened === null ? null : Math.round(a.opened)); if (a.got !== base) out.list.push(f.slice(0, 24) + ':' + base + '→' + a.got + '(' + b + ')'); }
}
console.log(JSON.stringify(out));
