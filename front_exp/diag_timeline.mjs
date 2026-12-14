// 時間軸：每 0.5 秒的拍攝角度（F 正面、O 斜側面、S 側面、. 沒有），正面那邊數完、角度那邊數完、clearLow
import { readFile } from 'node:fs/promises';
const R = process.argv[3] || '/home/user/claude-workspace';
const { parseRecording } = await import(R + '/js/data/replay-core.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { RepCounter } = await import(R + '/js/analysis/reps.js');
const { LUNGE_CONFIG } = await import(R + '/js/analysis/workouts.js');
const parsed = parseRecording(await readFile(process.argv[2], 'utf8'));
const W = parsed.meta.videoWidth, H = parsed.meta.videoHeight;
const pipe = new PosePipeline(), rc = new RepCounter(LUNGE_CONFIG);
const ev = [];
const fu = rc.front.update.bind(rc.front), cl = rc.front.clearLow.bind(rc.front);
let now = 0;
rc.front.update = (lm, t) => { const r = fu(lm, t); if (r && r.rep) ev.push([t, 'F-emit ratio=' + r.rep.minRatio.toFixed(2)]); return r; };
rc.front.clearLow = () => { ev.push([now, 'clearLow(low=' + (rc.front.low ? 'yes' : 'no') + ')']); cl(); };
let line = '', lastBucket = -1;
const t0 = parsed.frames[0].t;
for (const f of parsed.frames) {
    now = f.t;
    const p = pipe.process(f.raw, f.t, W, H);
    const r = rc.update(p, f.t);
    if (r.rep) ev.push([f.t, (r.rep.front ? 'COUNT-front' : 'COUNT-angle min=' + Math.round(r.rep.min)) + ' #' + rc.reps.length]);
    const v = !p || !p.view.view ? '.' : p.view.view[0].toUpperCase();
    line += v;
}
// 每 15 格一個字（0.5 秒）：取最多的
let s = '';
for (let i = 0; i < line.length; i += 15) {
    const c = {}; for (const ch of line.slice(i, i + 15)) c[ch] = (c[ch] || 0) + 1;
    s += Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
}
console.log('views per 0.5s:', s);
for (const [t, e] of ev) console.log(((t - t0) / 1000).toFixed(1).padStart(6), e);
