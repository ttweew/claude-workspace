// EC3D 真人的棒式：側面（tools/ec3d.mjs 的拍法）每一段算到幾秒；再用虛擬鏡頭從各方向拍（面對手機也算）。node ec3d_time.mjs <專案> <ec3d.json>
import { readFile } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, FILE] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { toRecording, restore, BODY25: B, TO_MP, LABELS } = await imp('tools/ec3d-convert.mjs'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), S = await imp('tests/person.mjs');
const { P } = await imp('js/skeleton/landmarks.js');
const seqs = JSON.parse(await readFile(FILE, 'utf8')); const list = (Array.isArray(seqs) ? seqs : seqs.sequences).filter(s => s.exercise === 'Plank'), M = 1.7 / 0.56, r = Math.PI / 180;
function time(frames, w, h) { const pipe = new PosePipeline(), t = new WorkoutTracker('plank'); let best = 0; for (const f of frames) { const o = t.update(pipe.process(f.raw, f.t, w, h), f.t); if (o.count) best = Math.max(best, o.count.seconds); } return { best, items: t.items.length + (t.counter.current ? 1 : 0) }; }
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * p)].toFixed(1);
const side = {}; for (const s of list) { const rec = toRecording(s), g = time(rec.frames, rec.meta.videoWidth, rec.meta.videoHeight); (side[s.label] ||= []).push(g.best / (rec.frames.at(-1).t / 1000) * 100); }
for (const [k, v] of Object.entries(side)) console.log('側面', LABELS.get('Plank').get(+k).name, v.length, '段，計到的時間佔幾 %（10%／50%／最多）', q(v, .1), q(v, .5), q(v, 1));
const names = Object.keys(P); const V = new Map();
for (const yaw of [0, 30, 45, 60, 75, 90]) for (const [cn, cam] of Object.entries(S.PHONES)) {
    const got = [], cos = Math.cos(cam.pitch * r), sin = Math.sin(cam.pitch * r);
    for (const s of list.filter(s => s.label === 1)) {
        const world = restore(s.frames, 'Plank'), mid = world[0].reduce((a, p) => a + p[1], 0) / 25, n = 45, all = [...Array(n).fill(world[0]), ...world, ...Array(n).fill(world.at(-1))], d = 2.5, a = yaw * r;
        const frames = all.map((f, i) => ({ t: Math.round(i * 1000 / 30), raw: TO_MP.map(j => { const [lx, fy, hz] = f[j].map((v, k) => (k === 1 ? v - mid : v) * M); const X = Math.cos(a) * fy + Math.sin(a) * lx, Z = d - Math.sin(a) * fy + Math.cos(a) * lx, Y = hz - cam.h, depth = Z * cos + Y * sin, up = Y * cos - Z * sin; return { x: 0.5 + 0.8 * X / depth * 640 / 480, y: 0.5 - 0.8 * up / depth, z: 0, visibility: 0.99 }; }) }));
        got.push(time(frames, 480, 640).best / (frames.at(-1).t / 1000) * 100);
    }
    V.set(yaw + cn, got.filter(x => x >= 80).length + '／' + got.length);
}
for (const yaw of [0, 30, 45, 60, 75, 90]) console.log('虛擬鏡頭 方向', yaw, Object.keys(S.PHONES).map(c => c + ' ' + V.get(yaw + c)).join('  '), '（做對的 33 段，計到 8 成以上的時間）');
