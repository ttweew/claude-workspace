// 真的用法走一遍的總結：每個動作 4 種手機高度 × 2、3、4 公尺 × 方向，剛好數對（棒式：計到 18 秒以上）的有幾格、其中看得到姿勢的幾格
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], which = process.argv[3].split(','), imp = p => import(pathToFileURL(join(W, p)).href), P = await import(pathToFileURL(process.argv[4]).href);
const { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
const GROUPS = { 側面: [0, 180, 15, 345], '斜 30°': [30, 330, 150, 210], '斜前、正面': [45, 60, 90] };
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, FPS = +(process.env.FPS || 30);
const thin = r => { if (FPS >= 30) return r; let next = -1; r.frames = r.frames.filter(f => { if (f.t < next) return false; next = f.t + 1000 / FPS * (0.7 + 0.6 * rnd()) - 5; return true; }); return r; };
for (const w of which) { const line = [];
    for (const [g, yaws] of Object.entries(GROUPS)) { let ok = 0, pose = 0, n = 0, over = 0, err = 0; const bad = [];
        for (const [phone, cam] of Object.entries(P.PHONES)) for (const d of [2, 3, 4]) for (const yaw of yaws) { const hold = w === 'plank', r = await analyzeRecording(parseRecording(JSON.stringify(thin(P.film(P.session(w, { d, yaw, n: hold ? 1 : 5 }), cam, { workout: w, fps: 20 })))), P.FRAME.w, P.FRAME.h, { workout: w }); n++;
            const right = hold ? r.reps.length === 1 && r.reps[0].seconds >= 11 : r.reps.length === 5; if (right) { ok++; if (hold || r.reps.every(x => !x.front)) pose++; } else bad.push(`${phone}${d}m${yaw}°:${hold ? (r.reps[0]?.seconds ?? 0).toFixed(0) + 's' : r.reps.length}`); if (!hold && r.reps.length > 5) over++; err += r.reps.filter(x => x.errors.length).length; }
        line.push(`${g} ${ok}/${n}（看得到姿勢 ${pose}${over ? '，多數 ' + over : ''}${err ? '，誤報 ' + err : ''}）${process.env.V && bad.length ? ' ✕ ' + bad.join(' ') : ''}`); }
    console.log(w.padEnd(8), line.join('  ')); }
