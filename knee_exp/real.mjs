// 用網站真正的程式（analyzeRecording）重跑：正面數的每一下有沒有報膝蓋內夾。node real.mjs <專案> <種類> <來源…>
import { readFileSync, readdirSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [repo, kind, ...src] = process.argv.slice(2), imp = p => import(pathToFileURL(repo + '/' + p).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
const tally = new Map(), add = (k, items) => { const t = tally.get(k) || { files: 0, reps: 0, front: 0, knees: 0, cave: 0, side: 0 }; t.files++; for (const it of items) { t.reps++; if (it.front) { t.front++; if (it.knees) t.knees++; if (it.errors.includes('cave')) { t.cave++; who.set(k + ' ' + id, (who.get(k + ' ' + id) || 0) + 1); } } else if (it.errors.includes('cave')) t.side++; } tally.set(k, t); }, who = new Map();
let id = '';
const run = async rec => (await analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout: 'squat' })).reps;
if (kind === 'rec') for (const f of src) { let p; try { p = parseRecording(readFileSync(f, 'utf8')); } catch { continue; } const n = f.split('/').pop(); id = n.slice(0, 11); add(/_(good|bad)_(front|diagonal|side)_([AB])/.exec(n)?.slice(1).join(' ') || n.slice(-6, -5) + ' ' + (n < 'w09' ? 'w00～08' : 'w09～20'), await run(p)); }
if (kind === 'ec3d') {
    const { restore, TO_MP } = await imp('tools/ec3d-convert.mjs'), d = JSON.parse(readFileSync(src[0], 'utf8')), M = 1.7 / 0.56 * 0.95;
    for (const yaw of [0, 15, 30]) for (const [cam, dist] of [[0.2, 2.5], [1, 2.5], [1, 3.5]]) for (const s of d.sequences) {
        if (s.exercise !== 'SQUAT') continue;
        const a = yaw * Math.PI / 180, W = 720, H = 1280, F = 1100, shot = restore(s.frames, s.exercise).map(f => TO_MP.map(j => { const [x, y, z] = f[j].map(v => v * M), xr = x * Math.cos(a) - y * Math.sin(a), depth = dist - (x * Math.sin(a) + y * Math.cos(a)); return { x: 0.5 + F * xr / depth / W, y: 0.5 - F * (z - cam) / depth / H, z: 0, visibility: 0.99 }; }));
        const all = [...Array(45).fill(shot[0]), ...shot, ...Array(45).fill(shot.at(-1))]; id = s.subject;
        add('標籤' + s.label + (['Sena', 'Vidit'].includes(s.subject) ? ' 考' : ' 選'), await run({ meta: { workout: 'squat', videoWidth: W, videoHeight: H }, frames: all.map((raw, i) => ({ t: Math.round(i * 1000 / 30), raw, world: null })) }));
    }
}
if (kind === 'zenodo') { const { parseCsv, toRecording } = await imp('tools/zenodo-squat.mjs'); for (const dir of src) for (const n of readdirSync(dir)) { const c = parseCsv(readFileSync(dir + '/' + n, 'utf8')); id = n.slice(0, 3); add(dir.split('/').pop(), await run(toRecording(c.frames || c))); } }
for (const [k, t] of [...tally].sort()) console.log(k.padEnd(18), JSON.stringify(t));
console.log([...who].sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x.join(':')).join('  '));
