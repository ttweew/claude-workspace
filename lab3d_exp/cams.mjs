// 3D 動作實驗室：三支手機同時拍同一個人，各自算出來的移動距離差多少。node cams.mjs <專案> <動作> <檔名中間> <第幾份> <共幾份>
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, WK, MID, K, N] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), DIR = join(W, '../datasets/mendeley/rec');
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js'), M3 = await imp('js/analysis/motion3d.js'), { misfiled } = await imp('tools/mendeley.mjs');
const med = v => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
const files = readdirSync(DIR).filter(f => f.includes(`_${MID}_front_A.json`)).filter((_, i) => i % +N === +K);
for (const f of files) { const id = f.slice(0, 11), row = { id };
    for (const view of ['side', 'diagonal', 'front']) { let r; try { r = parseRecording(readFileSync(join(DIR, `${id}_${MID}_${view}_A.json`), 'utf8')); } catch { continue; }
        const a = await analyzeRecording(r, r.meta.videoWidth, r.meta.videoHeight, { workout: WK }), t = Array.from(a.t); const NEW = !!M3.isLying, lying = NEW && M3.isLying(WK), w0 = M3.smoothWorld(a.world, a.n, t), w = lying ? M3.levelFloor(w0, a.n) : w0, axes = M3.bodyAxes(w, a.n), T = M3.trackFor(WK), out = [];
        for (const rep of a.reps) { const range = M3.trackRange(t, t.findIndex(x => x >= (rep.start + rep.end) / 2), a.reps); if (!range) continue; const hand = process.env.HAND, tp = hand ? (() => { const o = []; for (let i = range.from; i <= range.to; i++) { const p = M3.pointsAt(w, i); if (!p || !p[15] || !p[16] || !p[11] || !p[12]) continue; const m = (a, b) => [0, 1, 2].map(k => (a[k] + b[k]) / 2), h = m(p[15], p[16]), s = m(p[11], p[12]); o.push({ i, p: [s[0] - h[0], s[1] - h[1], s[2] - h[2]] }); } return o; })() : M3.trackPoints(w, range.from, range.to, T, lying); const q = M3.travelOf(tp, axes); if (q) out.push(q); }
        row[view] = { n: a.reps.length, up: med(out.map(q => q.up * 100)), fwd: med(out.map(q => q.forward * 100)), left: med(out.map(q => q.left * 100)), guessed: out[0] ? out[0].guessed.join('+') : '' }; }
    console.log(JSON.stringify(row)); }
