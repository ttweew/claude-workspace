// node run.mjs <專案>：每個動作 × 手機四種高度 × 拍攝方向，數到幾下、報了什麼錯
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
import * as M from './sim.mjs'; import { flow } from './flows.mjs';
export async function run(w, o = {}, cam = M.PHONES.桌上, ro = {}) {
    const id = w === 'split' ? 'lunge' : w, r = M.record(flow(w, o), cam, { workout: id, ...ro }), parsed = parseRecording(JSON.stringify(r.rec));
    const out = await analyzeRecording(parsed, r.w, r.h, { workout: id });
    return { ...out, marks: r.marks };
}
const text = (w, r) => { const errs = {}; for (const x of r.reps) for (const e of x.errors) errs[e] = (errs[e] || 0) + 1; const front = r.reps.filter(x => x.front).length;
    const n = w === 'plank' ? r.reps.map(h => Math.floor(h.seconds) + '秒').join('+') || '0' : r.reps.length + (front ? `(${front}只數)` : ''); return n + (Object.keys(errs).length ? ' ' + Object.entries(errs).map(([k, v]) => k + v).join(',') : ''); };
if (process.argv[1].endsWith('run.mjs')) {
    const which = (process.argv[3] || 'squat,lunge,split,pushup,plank').split(','), yaws = [0, 180, 30, 330, 60, 90, 270];
    for (const w of which) {
        console.log('\n' + w + '（標準，' + (w === 'plank' ? '1 次 20 秒' : '10 下') + '）  ' + yaws.map(y => (y + '°').padStart(16)).join(''));
        for (const [name, cam] of Object.entries(M.PHONES)) for (const d of [2, 3, 4]) {
            const cells = [];
            for (const yaw of yaws) cells.push(text(w, await run(w, { d, yaw, n: w === 'plank' ? 1 : 10 }, cam)));
            console.log((name + ' ' + d + 'm').padEnd(12), cells.map(c => c.padStart(16)).join(''));
        }
    }
}
