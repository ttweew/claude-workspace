// Mendeley 側面深蹲：站直時「髖 → 腳踝」和畫面垂直線差幾度（手機歪＋人本來就不是筆直）；差很多的列出來看畫面
import { analyzeRecording, parseRecording, pose, men, q, S, W } from './lib.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const { phoneTilt } = await import(W + '/js/analysis/calibrate.js'); const { ANGLE_KEYS } = await import(W + '/js/data/replay-core.js');
const K = ['LEFT_KNEE', 'RIGHT_KNEE'].map(k => ANGLE_KEYS.indexOf(k)), A = ANGLE_KEYS.length, dir = S + '/datasets/mendeley/rec/', out = [];
for (const name of readdirSync(dir).sort()) {
    if (!/squat_(good|bad)_side_A\.json$/.test(name)) continue; const info = men.parseName(name); if (!info || men.misfiled(info)) continue;
    const rec = parseRecording(readFileSync(dir + name, 'utf8')), w = rec.meta.videoWidth, h = rec.meta.videoHeight, r = await analyzeRecording(rec, w, h, { workout: 'squat' }), l = [];
    for (let i = 0; i < r.n; i++) { const lm = pose(r, i); if (!lm) continue; const k = Math.max(r.angles[i * A + K[0]] || 0, r.angles[i * A + K[1]] || 0); if (k < 155) continue; const t = phoneTilt({ landmarks: lm, width: w, height: h }); if (t !== null) l.push(t); }
    if (l.length >= 5) out.push({ name: name.replace('_A.json', ''), t: q(l, .5), n: l.length, w, h });
}
console.log(out.length, '支', [.05, .1, .25, .5, .75, .9, .95].map(p => q(out.map(x => x.t), p).toFixed(1)).join(' / '));
console.log(out.filter(x => Math.abs(x.t) > 6).map(x => x.name + ' ' + x.t.toFixed(1)).join('\n'));
