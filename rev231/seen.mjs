// 「看得到側面的腿」的時間比例：真人側面拍的深蹲大多是多少（門檻 0.8 會不會冤枉拍得好的）
import { readdir, readFile } from 'node:fs/promises';
const [root, dir, pattern] = process.argv.slice(2);
const { ANGLE_KEYS, VIEW_CODES, analyzeRecording, parseRecording } = await import(root + '/js/data/replay-core.js');
const K = ['LEFT_KNEE', 'RIGHT_KNEE'].map(k => ANGLE_KEYS.indexOf(k)), out = [];
for (const f of (await readdir(dir)).filter(f => new RegExp(pattern).test(f)).sort()) {
    const p = parseRecording(await readFile(dir + '/' + f, 'utf8'));
    const r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: 'squat' });
    let ok = 0, front = 0, noKnee = 0;
    for (let i = 0; i < r.n; i++) {
        const v = VIEW_CODES[r.view[i]], k = K.some(j => Number.isFinite(r.angles[i * ANGLE_KEYS.length + j]));
        if ((v === 'side' || v === 'oblique') && k) ok++; else if (v === 'front') front++; else noKnee++;
    }
    out.push([f, ok / r.n, front / r.n, noKnee / r.n, r.reps.length]);
}
const seen = out.map(o => o[1]).sort((a, b) => a - b), q = p => seen[Math.min(seen.length - 1, Math.floor(p * seen.length))];
console.log(pattern, out.length + ' 段；看得到側面的腿：最少 ' + q(0).toFixed(2) + '、一成 ' + q(0.1).toFixed(2) + '、一半 ' + q(0.5).toFixed(2) + '；不到 0.8 的 ' + seen.filter(v => v < 0.8).length + ' 段');
for (const o of out.filter(o => o[1] < 0.8)) console.log('  ', o[0], '看得到', o[1].toFixed(2), '正面', o[2].toFixed(2), '看不到膝蓋', o[3].toFixed(2), '數到', o[4]);
