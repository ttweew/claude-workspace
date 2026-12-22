// 做動作的那段時間，擋鬼點把人當成「沒有人」的比例；和什麼時候開始、因為什麼
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
import * as M from './sim.mjs'; import { flow } from './flows.mjs';
const yaws = [0, 180, 30, 330, 60, 90, 270], which = (process.argv[3] || 'squat,pushup,plank').split(',');
for (const w of which) {
    console.log('\n' + w + '  做動作時被當成沒有人的比例'.padEnd(20) + yaws.map(y => (y + '°').padStart(9)).join(''));
    for (const [name, cam] of Object.entries(M.PHONES)) for (const d of [2, 3, 4]) {
        const cells = [];
        for (const yaw of yaws) {
            const s = flow(w, { d, yaw, n: w === 'plank' ? 1 : 5 }), r = M.record(s, cam, {}), p = parseRecording(JSON.stringify(r.rec)), pipe = new PosePipeline();
            // 做動作的段：站好之後到最後站直之前
            const a = s.findIndex(([sec], i) => i >= 4), b = s.length - 4;
            let n = 0, no = 0; p.frames.forEach((f, i) => { const o = pipe.process(f.raw, f.t, r.w, r.h); if (r.marks[i].seg > a && r.marks[i].seg < b) { n++; if (!o) no++; } });
            cells.push(Math.round(no / n * 100) + '%');
        }
        console.log((name + ' ' + d + 'm').padEnd(28), cells.map(c => c.padStart(9)).join(''));
    }
}
