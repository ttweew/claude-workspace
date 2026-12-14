// MM-Fit 弓箭步、深蹲：網站（主要資料夾的程式，FRONT_SHARE 暫時設成很小）每一組正面數到的每一下，正面的格子佔幾成；這組多數還是少數
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const R = '/home/user/claude-workspace';
const { parseRecording } = await import(R + '/js/data/replay-core.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { RepCounter } = await import(R + '/js/analysis/reps.js');
const { LUNGE_CONFIG } = await import(R + '/js/analysis/workouts.js');
const { SQUAT_CONFIG } = await import(R + '/js/analysis/squat.js');
const { parseLabels } = await import(R + '/tools/mmfit.mjs');
const S = process.argv[2], ex = process.argv[3] || 'lunges';
const cfg = ex === 'lunges' ? LUNGE_CONFIG : SQUAT_CONFIG;
const labelDir = S + '/datasets/mmfit/labels', recDir = S + '/datasets/mmfit/rec2';
const names = new Set(await readdir(recDir));
const buckets = {};
for (const file of (await readdir(labelDir)).sort()) {
    const m = /^(w\d{2})_labels\.csv$/.exec(file); if (!m) continue;
    const labels = parseLabels(await readFile(join(labelDir, file), 'utf8'));
    for (const row of (labels.rows || []).filter(r => r.exercise === ex)) for (const side of ['A', 'B']) {
        const name = m[1] + '_' + ex + '_' + row.start + '_' + side + '.json';
        if (!names.has(name)) continue;
        const rec = parseRecording(await readFile(join(recDir, name), 'utf8'));
        const pipe = new PosePipeline(), rc = new RepCounter(cfg);
        const shares = [];
        const ff = rc.finishFront.bind(rc);
        rc.finishFront = r => { shares.push(rc.frontShare(r)); return ff(r); };
        for (const f of rec.frames) rc.update(pipe.process(f.raw, f.t, rec.meta.videoWidth, rec.meta.videoHeight), f.t);
        const diff = rc.reps.length - row.reps;
        for (const sh of shares) {
            const b = sh >= 0.5 ? '>=0.5' : sh >= 0.3 ? '0.3-0.5' : sh >= 0.1 ? '0.1-0.3' : '<0.1';
            const k = side + ' ' + b;
            buckets[k] = buckets[k] || { reps: 0, inOver: 0, inUnder: 0, inExact: 0 };
            buckets[k].reps++;
            buckets[k][diff > 0 ? 'inOver' : diff < 0 ? 'inUnder' : 'inExact']++;
        }
        if (diff > 0) console.log('OVER', name, 'got', rc.reps.length, 'truth', row.reps, 'front shares', shares.map(x => x.toFixed(2)).join(','));
    }
}
console.log(JSON.stringify(buckets, null, 0));
