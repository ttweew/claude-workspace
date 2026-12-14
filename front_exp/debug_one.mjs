import { readFile } from 'node:fs/promises';
const R = '/home/user/claude-workspace';
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { FrontCounter, HIP_RULES, hipHeight } = await import(R + '/js/analysis/front-count.js');
const { hipHeights } = await import(R + '/tools/hip-count.mjs');
const { parseCsv, toRecording } = await import(R + '/tools/zenodo-squat.mjs');
const p = parseCsv(await readFile(process.argv[2], 'utf8'));
const rec = toRecording(p.frames);
const pipe = new PosePipeline(), fc = new FrontCounter(HIP_RULES.squat);
const raw = hipHeights(rec.frames);
const out = [];
rec.frames.forEach((f, i) => {
  const pose = pipe.process(f.raw, f.t, rec.meta.videoWidth, rec.meta.videoHeight);
  const lm = pose ? pose.landmarks : null;
  const r = fc.update(lm, f.t);
  if (i % 6 === 0) {
    const vis = lm ? [23,24,27,28].map(j => (lm[j].visible === undefined ? 'u' : lm[j].visible ? 'v' : 'x') + lm[j].visibility.toFixed(2)).join(',') : 'null';
    out.push(`${i}: raw=${raw[i] === null ? '-' : raw[i].toFixed(3)} pipe=${lm && hipHeight(lm) !== null ? hipHeight(lm).toFixed(3) : '-'} ratio=${r.ratio === null ? '-' : r.ratio.toFixed(2)} ${vis}${r.rep ? ' REP' : ''}`);
  }
});
console.log(out.join('\n'));
