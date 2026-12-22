// 同一下（最低點差 0.3 秒以內），舊的和新的程式量到的數字差多少：node metrics.mjs <舊 repo> <新 repo> <錄製檔…>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [oldR, newR, ...files] = process.argv.slice(2);
const load = async r => ({ ...(await import(pathToFileURL(r + '/js/data/replay-core.js').href)), judge: (await import(pathToFileURL(r + '/js/analysis/ai-judge.js').href)).judgeRep });
const [O, N] = [await load(oldR), await load(newR)];
const med = xs => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? +s[s.length >> 1].toFixed(2) : null; };
const mean = xs => { const s = xs.filter(Number.isFinite); return s.length ? +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2) : null; };
const pairs = []; let onlyOld = 0, onlyNew = 0;
for (const f of files) {
    const t = readFileSync(f, 'utf8');
    const p1 = O.parseRecording(t), p2 = N.parseRecording(t), m = p1.meta;
    const a = (await O.analyzeRecording(p1, m.videoWidth, m.videoHeight, { workout: m.workout })).reps.filter(r => !r.front);
    const b = (await N.analyzeRecording(p2, m.videoWidth, m.videoHeight, { workout: m.workout })).reps.filter(r => !r.front);
    const used = new Set();
    for (const x of a) {
        const k = b.findIndex((y, i) => !used.has(i) && Math.abs(y.bottom - x.bottom) <= 0.3);
        if (k < 0) { onlyOld++; continue; }
        used.add(k); pairs.push([x, b[k], O.judge(m.workout, x), N.judge(m.workout, b[k])]);
    }
    onlyNew += b.length - used.size;
}
const col = (name, get) => { const o = pairs.map(p => get(p[0], p[2])), n = pairs.map(p => get(p[1], p[3])); console.log(name.padEnd(12), 'old', mean(o), 'new', mean(n), 'median diff', med(pairs.map((p, i) => n[i] - o[i]))); };
console.log('matched', pairs.length, 'only old', onlyOld, 'only new', onlyNew);
col('seconds', r => r.end - r.start); col('similarity', r => r.similarity); col('sway', r => r.sway); col('stalls', r => r.stalls); col('min', r => r.min); col('errors', r => (r.errors ? r.errors.length : 0));
col('ai good %', (r, j) => (j && j.ai && j.ai.label === 'good' ? 100 : j && j.ai ? 0 : NaN));
