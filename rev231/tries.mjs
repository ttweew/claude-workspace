// 「有蹲下去再站起來」的時間（不管夠不夠低）：找得到網站沒數的那幾下嗎
// 真人側面深蹲：把網站數到的當標準答案，看只用「比站直低 X 度」找到的，漏幾下、多幾下
import { readdir, readFile } from 'node:fs/promises';
const [root, dir, pattern] = process.argv.slice(2);
const { ANGLE_KEYS, analyzeRecording, parseRecording } = await import(root + '/js/data/replay-core.js');
const L = ANGLE_KEYS.indexOf('LEFT_KNEE'), R = ANGLE_KEYS.indexOf('RIGHT_KNEE'), N = ANGLE_KEYS.length;
export function dips(r, { down = 25, back = 12, least = 0.5 } = {}) {
    const raw = [];
    for (let i = 0; i < r.n; i++) {
        const v = [r.angles[i * N + L], r.angles[i * N + R]].filter(Number.isFinite);
        if (v.length) raw.push([r.t[i], v.reduce((a, b) => a + b, 0) / v.length]);
    }
    if (raw.length < 10) return [];
    // 前後五格的中間值：擋掉跳一下的
    const s = raw.map(([t], i) => { const w = raw.slice(Math.max(0, i - 2), i + 3).map(x => x[1]).sort((a, b) => a - b); return [t, w[w.length >> 1]]; });
    const top = s.map(x => x[1]).sort((a, b) => a - b)[Math.floor(s.length * 0.9)], out = [];
    let cur = null;
    for (const [t, v] of s) {
        if (!cur && v < top - down) cur = { start: t, min: v };
        else if (cur) { cur.min = Math.min(cur.min, v); if (v > top - back) { if (t - cur.start >= least) out.push({ ...cur, end: t }); cur = null; } }
    }
    return out;
}
let sets = 0, counted = 0, found = 0, more = 0, moreSets = 0; const odd = [];
for (const f of (await readdir(dir)).filter(f => new RegExp(pattern).test(f)).sort()) {
    const p = parseRecording(await readFile(dir + '/' + f, 'utf8'));
    const r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: 'squat' }), d = dips(r), used = new Set();
    let hit = 0;
    for (const rep of r.reps) { const k = d.findIndex((x, i) => !used.has(i) && x.start < rep.end && x.end > rep.start); if (k >= 0) { used.add(k); hit++; } }
    sets++; counted += r.reps.length; found += hit; more += d.length - used.size; if (d.length !== used.size) moreSets++;
    if (hit !== r.reps.length || d.length !== used.size) odd.push(f.replace('.json', '') + ' 網站 ' + r.reps.length + ' 對到 ' + hit + ' 另外 ' + d.filter((_, i) => !used.has(i)).map(x => Math.round(x.min) + '°@' + x.start.toFixed(0)).join(' '));
}
console.log(pattern, sets + ' 段，網站數到 ' + counted + '，找得到 ' + found + '，另外找到 ' + more + ' 下（' + moreSets + ' 段）');
if (process.env.SHOW) odd.forEach(o => console.log('  ', o));
