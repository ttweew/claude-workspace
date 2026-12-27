// EC3D 的棒式：新舊兩版記的錯不一樣的那幾段，把身體彎幾度一格一格畫出來。node ec3d_diff.mjs <新> <舊> <ec3d.json>
import { readFile } from 'node:fs/promises';
const [A, B, EC] = process.argv.slice(2), data = JSON.parse(await readFile(EC, 'utf8'));
const load = async W => { const m = p => import(W + '/' + p); return { ...(await m('tools/ec3d.mjs')), ...(await m('tools/ec3d-convert.mjs')), ...(await m('js/skeleton/pipeline.js')), ...(await m('js/analysis/tracker.js')), ...(await m('js/analysis/form.js')) }; };
const N = await load(A), O = await load(B);
const list = data.sequences.filter(s => s.exercise === 'Plank' && N.checkSequence(s) === null), codes = N.subjectCodes(data.sequences.filter(s => N.checkSequence(s) === null));
const run = (L, s) => { const rec = L.toRecording(s), pipe = new L.PosePipeline(), tr = new L.WorkoutTracker('plank'), line = []; for (const f of rec.frames) { const p = pipe.process(f.raw, f.t, rec.meta.videoWidth, rec.meta.videoHeight), o = tr.update(p, f.t), g = tr.counter.lastGood === f.t, v = o.form.m && o.form.m.sag !== null && o.form.m.sag !== undefined ? L.bendDegrees(o.form.m.sag) : null; line.push([f.t, v, g, tr.counter.lastLying === f.t]); } tr.interrupt(); return { items: tr.items, line }; };
const why = i => i.map(x => x.errors.join('+') || '沒有錯').join('｜') || '沒有紀錄';
for (const s of list) {
    const n = run(N, s), o = run(O, s); if (why(n.items) === why(o.items)) continue;
    const L = n.line, k = Math.max(1, Math.round(L.length / 24));
    console.log(s.label === 1 ? '做對' : s.label === 7 ? '塌腰' : '標籤' + s.label, JSON.stringify(s.subject ?? codes?.get?.(s) ?? ''), (L.at(-1)[0] / 1000).toFixed(1) + '秒', '舊', why(o.items), '→ 新', why(n.items), '一直線', (L.filter(x => x[2]).length / L.length * 100).toFixed(0) + '%');
    console.log('   ', L.filter((_, i) => i % k === 0).map(x => (x[1] === null ? '—' : x[1].toFixed(0)) + (x[2] ? '' : '*')).join(' '));
}
