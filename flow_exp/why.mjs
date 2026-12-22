// node why.mjs <專案> <動作> <手機> <距離> <方向> [每幾秒印一行]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
import * as M from './sim.mjs'; import { flow } from './flows.mjs';
const [, , W, w, phone, d, yaw, every = 0.5, kind = 'good', from = 0, to = 99] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { framingAdvice } = await imp('js/analysis/framing.js');
const id = w === 'split' ? 'lunge' : w, r = M.record(flow(w, { d: +d, yaw: +yaw, n: w === 'plank' ? 1 : 4, kind }), M.PHONES[phone], { workout: id });
const parsed = parseRecording(JSON.stringify(r.rec)), pipe = new PosePipeline(), tr = new WorkoutTracker(id);
let next = 0;
parsed.frames.forEach((f, i) => {
    const p = pipe.process(f.raw, f.t, r.w, r.h), o = tr.update(p, f.t), t = f.t / 1000, m = r.marks[i];
    if (o.calibrated) console.log('  ★ 校正', JSON.stringify(o.calibrated));
    if (o.done) console.log('  ● ' + (id === 'plank' ? '一次' : '第 ' + tr.items.length + ' 下'), JSON.stringify({ min: o.done.min, depth: o.done.depth, front: o.done.front, errors: o.done.errors, peaks: o.done.peaks, start: o.done.start, end: o.done.end }));
    if (t < next || t < +from || t > +to) return; next = t + +every;
    const c = o.count || {}, a = p ? p.angles : {}, fm = o.form.m || {};
    console.log(t.toFixed(1).padStart(5), '段' + String(m.seg).padEnd(3), p ? p.view.view + ' ' + (p.view.ratio ?? NaN).toFixed(2) + ' 朝' + p.view.facing : '沒人', '膝', Math.round(a.LEFT_KNEE), Math.round(a.RIGHT_KNEE), '真', Math.round(m.truth), c.state, '數字', c.value === null || c.value === undefined ? '-' : Math.round(c.value), '前傾', fm.lean === null || fm.lean === undefined ? '-' : fm.lean.toFixed(0), '腳跟', fm.heel === null || fm.heel === undefined ? '-' : fm.heel.toFixed(2), 'sag', fm.sag === null || fm.sag === undefined ? '-' : fm.sag.toFixed(2), '錯', o.form.errors.map(e => e.id).join(), '｜', c.hint ? c.hint.text || c.hint : '', p ? framingAdvice(p.landmarks).text : '');
});
