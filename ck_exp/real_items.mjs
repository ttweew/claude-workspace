// 真人的錄影當體檢的某一項：走不走得完、結果是什麼。node real_items.mjs <專案> <第幾項 0～2> <資料夾> <檔名規則> [只列出走不完的]
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readdirSync, readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const [W, at, dir, re, show] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { seesOcclusion, keyOfFile } = await imp('js/ai/models.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js'), { CheckRun, verdict } = await imp('js/analysis/checkup.js');
let n = 0, done = 0, wrong = 0; const out = {}, stuck = [], reps = [];
for (const f of readdirSync(dir).filter(x => new RegExp(re).test(x)).sort()) {
    const rec = parseRecording(readFileSync(join(dir, f), 'utf8')), pipe = new PosePipeline(), run = new CheckRun(); pipe.nearByFacing = !seesOcclusion(keyOfFile(rec.meta.model));
    run.index = +at; run.introduced = true; const id = run.step.id, t = new WorkoutTracker(run.step.workout); let end = false, said = 0, how = '';
    for (const g of rec.frames) {
        const pose = pipe.process(g.raw, g.t, rec.meta.videoWidth, rec.meta.videoHeight), tr = t.update(pose, g.t), c = tr.count;
        if (tr.done && !run.counts(tr.done)) { const w = run.wrongView(tr.done); if (w) { said++; if (run.refuse) run.refuse(); } t.undo(tr); }
        if (run.miss && c.missed && run.miss(c.missed)) said++;
        if ((tr.done || (run.miss && c.missed)) && run.reached(run.step.workout, c.reps, t.items)) { end = true; how = '做完'; break; }
        const s = run.idle && run.idle(g.t, !!pose, c.state === 'down' || c.state === 'squat', run.tries(t.items.length)); if (s && s.next) { end = true; how = '不等了'; break; }
    }
    n++; wrong += said > 0; const last = rec.frames[rec.frames.length - 1].t;
    if (!end) { stuck.push(f + ' 數到 ' + t.items.length + (run.low ? '＋淺 ' + run.low.length : '') + (said ? '、說站錯邊 ' + said + ' 次' : '')); continue; }
    done++; reps.push(run.tries ? run.tries(t.items.length) : t.items.length); run.record(t.items); const v = verdict(id, run.rows[id]), k = v.level + (v.level === 'none' ? '：' + v.value : ''); out[k] = (out[k] || 0) + 1;
}
console.log('第', +at + 1, '項', re, n, '組，走得完', done, '，說過站錯邊的', wrong, '組，做了', reps.length ? Math.min(...reps) + '～' + Math.max(...reps) : '－', '下', JSON.stringify(out)); if (show) console.log(stuck.slice(0, +show).join('\n'));
