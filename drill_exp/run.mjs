// 用法：node run.mjs <工作資料夾> [只跑名字裡有這個字的]
import { pathToFileURL } from 'node:url';
import { film, PHONES, FRAME } from './person_x.mjs';
import { MOVES, HOLDS } from './moves.mjs';
const wt = process.argv[2], only = process.argv[3];
const at = p => import(pathToFileURL(`${wt}/${p}`));
const { PosePipeline } = await at('js/skeleton/pipeline.js'), { WorkoutTracker } = await at('js/analysis/tracker.js'), { parseRecording } = await at('js/data/replay-core.js');
const VIEWS = { 側面: [0, 180], 斜: [45, 135], 正面: [90] };
let seed = 300;
function watch(workout, script, phone) {
    const rec = parseRecording(JSON.stringify(film(script, phone, { seed: seed++, workout }))), pipe = new PosePipeline(), tr = new WorkoutTracker(workout);
    let last = null, end = 0; const prompts = {};
    for (const f of rec.frames) { const q = tr.update(pipe.process(f.raw, f.t, FRAME.w, FRAME.h), f.t); if (q && q.prompt) prompts[q.prompt] = (prompts[q.prompt] || 0) + 1; last = q; end = f.t; }
    return { items: tr.items, counter: tr.counter, end, prompts, last };
}
const errs = it => (it.errors || []).map(e => (typeof e === 'string' ? e : e.id));
for (const [name, m] of Object.entries(MOVES)) {
    if (only && !name.includes(only)) continue;
    const cells = [];
    for (const [view, yaws] of Object.entries(VIEWS)) {
        let ok = 0, n = 0, got = 0; const err = {}, depth = {}; const bad = [];
        for (const [pn, phone] of Object.entries(PHONES)) for (const yaw of yaws) {
            const { items } = watch(m.workout, m.script(yaw), phone);
            n++; got += items.length; if (items.length === m.n) ok++; else bad.push(`${pn}${yaw}:${items.length}`);
            for (const it of items) { for (const e of errs(it)) err[e] = (err[e] || 0) + 1; const d = it.front ? '只數' : it.quality || it.depth || '?'; depth[d] = (depth[d] || 0) + 1; }
        }
        cells.push(`${view} ${ok}/${n}（${got}/${n * m.n}）${Object.keys(err).length ? ' 錯：' + Object.entries(err).map(([k, v]) => k + v).join(' ') : ''} ${Object.entries(depth).map(([k, v]) => k + v).join(' ')}${bad.length ? ' ✗' + bad.join(' ') : ''}`);
    }
    console.log(name + '\n   ' + cells.join('\n   '));
}
for (const [name, m] of Object.entries(HOLDS)) {
    if (only && !name.includes(only)) continue;
    const cells = [];
    for (const [view, yaws] of Object.entries(VIEWS)) for (const [pn, phone] of Object.entries(PHONES)) {
        const { items, counter, end, prompts } = watch(m.workout, m.script(yaws[0]), phone);
        const sec = items.reduce((a, x) => a + (x.seconds || 0), 0) + (counter && counter.current ? (counter.current.seconds ?? (end - counter.current.start) / 1000) : 0);
        cells.push(`${view}${pn} ${sec.toFixed(1)}`);
    }
    console.log(name + `（該是 ${m.sec} 秒）\n   ` + cells.join('｜'));
}
