// Mendeley：網站的做法少數的，是不是都在開頭（還沒量到站直的高度）
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const R = '/home/user/claude-workspace';
const { parseRecording } = await import(R + '/js/data/replay-core.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const { FrontCounter, HIP_RULES } = await import(R + '/js/analysis/front-count.js');
const { hipHeights } = await import(R + '/tools/hip-count.mjs');
const rule = HIP_RULES.squat;
function offlineEnds(frames) {   // 和 tools/hip-count.mjs 一樣，多記每一下結束的時間
    const h = hipHeights(frames), half = 2;
    const s = h.map((v, i) => { if (v === null) return null; const w = h.slice(Math.max(0, i - half), i + half + 1).filter(x => x !== null); return w.reduce((a, b) => a + b, 0) / w.length; });
    const sorted = s.filter(x => x !== null).sort((a, b) => a - b); if (sorted.length < 30) return null;
    const h0 = sorted[Math.floor(sorted.length * 0.95)]; if (!(h0 > 0)) return null;
    const ends = []; let low = false;
    s.forEach((v, i) => { if (v === null) return; if (!low && v / h0 < rule.down) low = true; else if (low && v / h0 > rule.up) { low = false; ends.push(frames[i].t); } });
    return ends;
}
const md = process.argv[2];
let same = 0, sameAfter = 0, n = 0; const firstStand = [];
for (const f of (await readdir(md)).filter(f => /_squat_(good|bad)_(front|diagonal)_[AB]\.json$/.test(f)).sort()) {
    const rec = parseRecording(await readFile(join(md, f), 'utf8'));
    const off = offlineEnds(rec.frames); if (off === null) continue;
    const pipe = new PosePipeline(), fc = new FrontCounter(rule); const on = []; let ready = null;
    for (const fr of rec.frames) { const p = pipe.process(fr.raw, fr.t, rec.meta.videoWidth, rec.meta.videoHeight); const r = fc.update(p ? p.landmarks : null, fr.t); if (ready === null && r.ratio !== null) ready = fr.t; if (r.rep) on.push(r.rep.end); }
    n++; if (on.length === off.length) same++;
    const T = 6000;   // 只比 6 秒以後才做完的
    if (on.filter(t => t > T).length === off.filter(t => t > T).length) sameAfter++;
}
console.log('same total', same, '/', n, '| same counting only reps ending after 6 s', sameAfter, '/', n);
