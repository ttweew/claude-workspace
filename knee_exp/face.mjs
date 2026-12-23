// 站直的時候：肩寬÷腿長、(肩寬+髖寬)÷(2×軀幹)，看正對和斜 45° 分不分得開。每個檔一行
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const [repo, ...src] = process.argv.slice(2), imp = p => import(pathToFileURL(repo + '/' + p).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { viewRatio } = await imp('js/analysis/view.js'), { FrontCounter, HIP_RULES } = await imp('js/analysis/front-count.js');
const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
for (const f of src) {
    let p; try { p = parseRecording(readFileSync(f, 'utf8')); } catch { continue; }
    const asp = p.meta.videoWidth / p.meta.videoHeight, c = new FrontCounter(HIP_RULES.squat), a = [], b = [];
    for (const fr of p.frames) { const r = c.update(fr.raw, fr.t); if (!fr.raw || !r.ratio || r.ratio < 0.95) continue; const q = fr.raw, leg = (q[27].y + q[28].y - q[23].y - q[24].y) / 2; a.push(Math.abs(q[11].x - q[12].x) * asp / leg); b.push(viewRatio(q, p.meta.videoWidth, p.meta.videoHeight)); }
    console.log(JSON.stringify({ f: f.split('/').pop(), wide: med(a) && +med(a).toFixed(3), view: med(b) && +med(b).toFixed(3) }));
}
