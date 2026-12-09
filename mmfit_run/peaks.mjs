// 每一組：手肘角度（每一格取兩邊比較大的那個看得到的值，近似網站的「比較清楚的那一側」）的每一個高點、低點
import { readFile } from 'node:fs/promises';
const repo = '/home/user/claude-workspace';
const { parseRecording, analyzeRecording, ANGLE_KEYS } = await import(repo + '/js/data/replay-core.js');
for (const f of process.argv.slice(2)) {
    const parsed = parseRecording(await readFile(f, 'utf8'));
    const m = parsed.meta;
    const r = await analyzeRecording(parsed, m.videoWidth, m.videoHeight, { workout: 'pushup' });
    const A = ANGLE_KEYS.length, eL = ANGLE_KEYS.indexOf('LEFT_ELBOW'), eR = ANGLE_KEYS.indexOf('RIGHT_ELBOW');
    const L = [], R = [];
    for (let i = 0; i < r.n; i++) { L.push(r.angles[i * A + eL]); R.push(r.angles[i * A + eR]); }
    // 每 1 秒的區間：最大、最小（兩邊各自）
    const seg = [];
    for (let s = 0; s < r.n; s += 30) {
        const pick = arr => { const v = arr.slice(s, s + 30).filter(Number.isFinite); return v.length ? [Math.round(Math.min(...v)), Math.round(Math.max(...v))] : null; };
        const l = pick(L), rr = pick(R);
        seg.push((l ? 'L' + l[0] + '-' + l[1] : 'L·') + '/' + (rr ? 'R' + rr[0] + '-' + rr[1] : 'R·'));
    }
    const seenL = L.filter(Number.isFinite).length, seenR = R.filter(Number.isFinite).length;
    console.log(f.split('/').pop(), 'reps', r.reps.length, 'seen L/R', seenL + '/' + seenR + ' of ' + r.n);
    console.log('  per second min-max:', seg.slice(2, 16).join('  '));
}
