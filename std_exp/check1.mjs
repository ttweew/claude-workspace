// 改完的網站 vs 以前：三份有標深度的資料、Mendeley、MM-Fit：次數、每一下的頭尾、膝蓋最低角度要一模一樣，只有深度的字變
import { S, W, parseRecording, men } from './lib.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const OLD = process.argv[4], N = await import(W + '/js/data/replay-core.js'), O = await import(OLD + '/js/data/replay-core.js');
const dir = S + '/datasets/mendeley/rec/', part = Number(process.argv[5] || 0), parts = Number(process.argv[6] || 1); let same = 0, diff = 0, reps = 0; const tab = {};
const list = readdirSync(dir).filter(n => /_(A|B)\.json$/.test(n)).sort().filter((_, i) => i % parts === part);
for (const name of list) {
    const info = men.parseName(name); if (!info) continue; const w = info.exercise === 'squat' ? 'squat' : 'pushup', text = readFileSync(dir + name, 'utf8');
    const run = async m => { const rec = m.parseRecording(text); return (await m.analyzeRecording(rec, rec.meta.videoWidth, rec.meta.videoHeight, { workout: w })).reps; };
    const a = await run(O), b = await run(N), key = l => JSON.stringify(l.map(r => [r.start, r.bottom, r.end, r.min, r.front || false, r.errors, r.similarity, w === 'squat' ? null : r.depth, r.sway, r.features]));
    if (key(a) === key(b)) same++; else { diff++; console.log('不一樣', name); }
    reps += b.length;
    if (w === 'squat') b.forEach((r, i) => { if (!r.front) { const k = a[i].depth + '→' + r.depth; tab[k] = (tab[k] || 0) + 1; } });
}
console.log('一樣', same, '不一樣', diff, '下數', reps, tab);
