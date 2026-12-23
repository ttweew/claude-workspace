// 站直時屁股離腳踝是上身（或肩寬）的幾倍：真人站著（膝蓋 ≥150、不動）和蹲到底各多少。node tall.mjs <專案> <資料夾> <檔名包含> [幾個檔]
import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, DIR, HAS, N = '40'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { hipPoints } = await imp('js/analysis/front-count.js');
const q = (v, p) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2) : '-'; };
const files = readdirSync(DIR).filter(f => f.includes(HAS) && f.endsWith('.json')), step = Math.max(1, Math.floor(files.length / N)), all = { 站直: [], 膝蓋100以下: [], 上身: [] };
for (const f of files.filter((x, i) => i % step === 0).slice(0, N)) {
    let r; try { r = parseRecording(readFileSync(join(DIR, f), 'utf8')); } catch (e) { continue; }
    const pipe = new PosePipeline(), w = r.meta?.videoWidth || 1280, h = r.meta?.videoHeight || 720;
    for (const fr of r.frames) {
        const raw = fr.raw; 
        const p = pipe.process(raw, fr.t, w, h); if (!p) continue;
        const m = hipPoints(p.landmarks); if (!m || !m.leg) continue;
        const ratio = m.leg / Math.max(m.torso, m.wide * w / h), knees = [p.angles.LEFT_KNEE, p.angles.RIGHT_KNEE].filter(Number.isFinite), k = knees.length ? Math.max(...knees) : null;
        if (k !== null && k >= 160) all.站直.push(ratio); else if (k !== null && k < 100) all.膝蓋100以下.push(ratio);
    }
}
for (const [k, v] of Object.entries(all)) if (v.length) console.log(k, v.length, '5%', q(v, .05), '10%', q(v, .1), '中位數', q(v, .5), '90%', q(v, .9), '95%', q(v, .95));
