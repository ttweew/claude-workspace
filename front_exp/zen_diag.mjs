// Zenodo：每一段（1 下）FrontCounter 自己數幾下、網站的 RepCounter（工作資料夾的程式）數幾下
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const R = process.argv[3];
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { FrontCounter, HIP_RULES } = await import(R + '/js/analysis/front-count.js');
const { RepCounter } = await import(R + '/js/analysis/reps.js');
const { SQUAT_CONFIG } = await import(R + '/js/analysis/squat.js');
const { parseCsv, toRecording } = await import(R + '/tools/zenodo-squat.mjs');
const base = process.argv[2];
const who = process.argv[4] || 'p01';
const out = {};
for (const folder of (await readdir(base)).sort()) {
    for (const f of (await readdir(join(base, folder))).filter(x => x.startsWith(who + '_') && x.endsWith('.csv')).sort()) {
        const p = parseCsv(await readFile(join(base, folder, f), 'utf8')); if (p.why) continue;
        const rec = toRecording(p.frames);
        const W = rec.meta.videoWidth, H = rec.meta.videoHeight;
        const p1 = new PosePipeline(), fc = new FrontCounter(HIP_RULES.squat), p2 = new PosePipeline(), rc = new RepCounter(SQUAT_CONFIG);
        let alone = 0, minRatio = 9, seen = 0;
        for (const fr of rec.frames) {
            const a = p1.process(fr.raw, fr.t, W, H);
            const u = fc.update(a ? a.landmarks : null, fr.t);
            if (u.ratio !== null && u.ratio !== undefined) { seen++; minRatio = Math.min(minRatio, u.ratio); }
            if (u.rep) alone++;
            rc.update(p2.process(fr.raw, fr.t, W, H), fr.t);
        }
        out[f] = [alone, rc.reps.length, seen, rec.frames.length, minRatio === 9 ? null : minRatio.toFixed(2)];
    }
}
for (const [f, v] of Object.entries(out)) if (v[0] !== 1 || v[1] !== 1) console.log(f, 'alone', v[0], 'site', v[1], 'ratioFrames', v[2] + '/' + v[3], 'minRatio', v[4]);
console.log(who, 'segments', Object.keys(out).length);
