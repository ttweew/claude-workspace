import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href);
const { checkScript, runCheck } = await imp('tests/checkup.mjs'), { film, PHONES, FRAME } = await imp('tests/person.mjs'), { CheckRun } = await imp('js/analysis/checkup.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
for (const phone of ['椅子上', '桌上']) for (const deep of [100, 102, 106, 108, 112, 120, 128, 134]) { const r = runCheck(checkScript({ deep }), PHONES[phone]); if (r.said.length) console.log('有問題', phone, deep, r.said.join('、')); }
for (const [phone, deep] of [['椅子上', 108], ['椅子上', 106], ['桌上', 102]]) {
    const pipe = new PosePipeline(); let t = new WorkoutTracker('squat'), last = 0, buf = [];
    for (const f of film(checkScript({ deep }), PHONES[phone]).frames) {
        const pose = pipe.process(f.landmarks.map(([x, y, z, visibility]) => ({ x, y, z, visibility })), f.t, FRAME.w, FRAME.h), tr = t.update(pose, f.t), fr = t.counter.front;
        if (fr.deep) buf.push((f.t / 1000).toFixed(2) + pose.view.view[0] + (fr.facing(FRAME.w / FRAME.h) ? '正' : '斜'));
        if (tr.done) { if (tr.done.front) console.log(phone, deep, tr.done.n, tr.done.askew, tr.done.knees, buf.length, buf.slice(0, 3).join(' '), '…', buf.slice(-2).join(' ')); buf = []; }
    }
}
