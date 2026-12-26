// 屁股往下 13%～25% 的那些：真的蹲得淺（REHAB26 標註的）和休息時亂動（MM-Fit 組間）差在哪裡
//   DROP=0.13 node feat.mjs <wt_drop> <rehab26>
import { pathToFileURL } from 'node:url'; import { readFile, readdir, writeFile } from 'node:fs/promises'; import { join } from 'node:path';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', [, , P, D] = process.argv, im = f => import(pathToFileURL(P + '/' + f).href);
const { WORKOUTS } = await im('js/analysis/workouts.js'), { PosePipeline } = await im('js/skeleton/pipeline.js'), { parseRecording } = await im('js/data/replay-core.js'), R = await im('tools/rehab26.mjs'), { readNpy } = await im('tools/npy.mjs'), { P: J } = await im('js/skeleton/landmarks.js');
const med = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
// 數一段；每一個只數次數的，量：掉多少、幾秒、腳動多少（開始 vs 結束、過程中最多）、軀幹縮多少、腿縮短多少、肩膀寬變化
function run(frames, W, H, yolo) {
    const pipe = new PosePipeline(); pipe.nearByFacing = yolo; const c = WORKOUTS.squat.create(), hist = [], out = [];
    for (const f of frames) { const q = pipe.process(f.raw, f.t, W, H); if (q) { const lm = q.landmarks, a = H / W, pt = i => lm[i]; hist.push({ t: f.t, lx: pt(J.LEFT_ANKLE).x / a, ly: pt(J.LEFT_ANKLE).y, rx: pt(J.RIGHT_ANKLE).x / a, ry: pt(J.RIGHT_ANKLE).y, lv: pt(J.LEFT_ANKLE).visibility, rv: pt(J.RIGHT_ANKLE).visibility, hip: (pt(J.LEFT_HIP).y + pt(J.RIGHT_HIP).y) / 2, sh: (pt(J.LEFT_SHOULDER).y + pt(J.RIGHT_SHOULDER).y) / 2, sw: Math.abs(pt(J.LEFT_SHOULDER).x - pt(J.RIGHT_SHOULDER).x) / a, hx: (pt(J.LEFT_HIP).x + pt(J.RIGHT_HIP).x) / 2 / a }); }
        c.update(q, f.t); }
    for (const r of c.reps) { if (!r.front) { out.push({ ...r, front: false }); continue; }
        const at = (a, b) => hist.filter(h => h.t >= a * 1000 && h.t <= b * 1000), s = at(r.start - 0.15, r.start + 0.15), e = at(r.end - 0.15, r.end + 0.15), m = at(r.bottom - 0.15, r.bottom + 0.15), all = at(r.start, r.end), g = (l, k) => med(l.map(x => x[k])), leg = c.front.leg;
        const foot = (A, B) => Math.max(Math.hypot(g(A, 'lx') - g(B, 'lx'), g(A, 'ly') - g(B, 'ly')), Math.hypot(g(A, 'rx') - g(B, 'rx'), g(A, 'ry') - g(B, 'ry'))) / leg;
        out.push({ ...r, drop: 1 - r.minRatio, sec: r.end - r.start, feetSE: foot(s, e), feetSM: foot(s, m), torso: (g(m, 'hip') - g(m, 'sh')) / (g(s, 'hip') - g(s, 'sh')), torsoSE: (g(e, 'hip') - g(e, 'sh')) / (g(s, 'hip') - g(s, 'sh')), side: Math.abs(g(m, 'hx') - g(s, 'hx')) / leg, sw: g(m, 'sw') / g(s, 'sw'), swSE: g(e, 'sw') / g(s, 'sw'), vis: Math.min(med(all.map(h => h.lv)), med(all.map(h => h.rv))) }); }
    return out;
}
const rows = [];
const REC = S + '/datasets/mmfit_rest/rec', clips = new Map(JSON.parse(await readFile(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
for (const f of (await readdir(REC)).sort()) { const m = /^(w\d{2}_squats_\w+)_([AB])\.json$/.exec(f), c = m && clips.get(m[1]); if (!c) continue; let p; try { p = parseRecording(await readFile(join(REC, f), 'utf8')); } catch { continue; }
    const a = c.rest[0] - c.a + (c.kind === 'lead' || c.kind === 'before' ? 0 : 1), b = c.rest[1] - c.a + (['lead', 'rest', 'before'].includes(c.kind) ? .5 : 0), t0 = p.frames[0].t / 1000;
    for (const r of run(p.frames, p.meta.videoWidth, p.meta.videoHeight, m[2] === 'B')) if (r.front && r.end - t0 > a && r.end - t0 <= b) rows.push({ src: 'rest' + m[2], name: m[1] + ':' + (r.start - t0).toFixed(1), ...r }); }
const sets = R.setsOf(R.parseSegments(await readFile(join(D, 'Segmentation.csv'), 'utf8'))).filter(s => s.exercise === 6 && s.v <= 50), files = new Map();
for (const s of sets) { const f = join(D, 'mediapipe/ex6', s.video + '_cam' + s.camera + '_2d.npy'); if (!files.has(f)) files.set(f, await readNpy(f));
    for (const r of run(R.framesOf(files.get(f), s), 1080, 1920, false)) if (r.front) { const fr = s.from + r.bottom * 30, L = s.reps.find(x => fr >= x.first && fr <= x.last); rows.push({ src: L ? 'rep' : 'extra', p: s.person, v: s.v, err: L?.error, name: s.person + ':' + s.v, ...r }); } }
await writeFile(S + '/drop_exp/feat.json', JSON.stringify(rows.map(({ samples, ...r }) => r)));
const f2 = x => (Number.isFinite(x) ? x.toFixed(2) : ' — '), show = r => [r.src, r.name, 'drop', f2(r.drop), '秒', f2(r.sec), '腳(頭尾)', f2(r.feetSE), '腳(頭到最低)', f2(r.feetSM), '軀幹', f2(r.torso), '軀幹尾', f2(r.torsoSE), '左右', f2(r.side), '肩', f2(r.sw), '肩尾', f2(r.swSE)].join(' ');
for (const r of rows.filter(r => r.src !== 'rep')) console.log(show(r));
const real = rows.filter(r => r.src === 'rep'), q = (l, k) => { const s = l.map(r => r[k]).filter(Number.isFinite).sort((a, b) => a - b); return [0, .05, .25, .5, .75, .9, .95, .99, 1].map(p => f2(s[Math.min(s.length - 1, Math.floor(p * s.length))])).join(' '); };
for (const [n, l] of [['真的（往下不到 25%）', real.filter(r => r.drop < .25)], ['真的（25% 以上）', real.filter(r => r.drop >= .25)]]) { console.log('##', n, l.length, '分位 0 5 25 50 75 90 95 99 100'); for (const k of ['drop', 'sec', 'feetSE', 'feetSM', 'torso', 'torsoSE', 'side', 'sw', 'swSE']) console.log('  ', k, q(l, k)); }
