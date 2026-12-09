import { readFile } from 'node:fs/promises';
const repo = '/home/user/claude-workspace';
const { parseRecording, analyzeRecording, ANGLE_KEYS, VIEW_CODES } = await import(repo + '/js/data/replay-core.js');
for (const f of process.argv.slice(2)) {
    const parsed = parseRecording(await readFile(f, 'utf8'));
    const m = parsed.meta;
    const r = await analyzeRecording(parsed, m.videoWidth, m.videoHeight, { workout: 'pushup' });
    const A = ANGLE_KEYS.length, eL = ANGLE_KEYS.indexOf('LEFT_ELBOW'), eR = ANGLE_KEYS.indexOf('RIGHT_ELBOW');
    const views = {}; let present = 0;
    const elbow = [];
    for (let i = 0; i < r.n; i++) {
        if (r.present[i]) present++;
        const v = VIEW_CODES[r.view[i]] || 'none'; views[v] = (views[v] || 0) + 1;
        const e = [r.angles[i * A + eL], r.angles[i * A + eR]].filter(Number.isFinite);
        elbow.push(e.length ? Math.round(Math.min(...e)) : null);
    }
    const ratios = [...r.ratio].filter(Number.isFinite).sort((a, b) => a - b);
    console.log(f.split('/').pop(), 'reps', r.reps.length, 'present', present + '/' + r.n, 'views', JSON.stringify(views), 'ratio med', ratios.length ? ratios[ratios.length >> 1].toFixed(2) : '-');
    // 每 15 格（半秒）印一次手肘角度和拍攝角度
    const line = [];
    for (let i = 60; i < r.n - 60; i += 15) line.push((elbow[i] ?? '·') + (VIEW_CODES[r.view[i]] === 'front' ? 'F' : VIEW_CODES[r.view[i]] === 'oblique' ? 'o' : ''));
    console.log('  elbow(F=front,o=oblique):', line.join(' '));
}
