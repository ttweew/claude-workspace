// 真人：現在會計時的那些格子（棒式的 good），肩膀比手肘高多少（以身體長或 1.25 倍肩寬取大的為 1），分布。node prop_real.mjs <專案> <資料夾> <關鍵字> <A|B> [list]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A', LIST = ''] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { P, isVisible } = await imp('js/skeleton/landmarks.js');
const { PLANK_CONFIG: C } = await imp('js/analysis/workouts.js');
const N = 16, bins = Array(N).fill(0), per = []; let ms = 0;
for (const n of (await readdir(REC)).filter(n => n.includes(KEY) && n.endsWith('_' + SIDE + '.json')).sort()) {
    const p = parseRecording(await readFile(join(REC, n), 'utf8')), m = p.meta, pipe = new PosePipeline(), w = m.videoWidth, h = m.videoHeight; let last = null, on = 0, low = 0;
    for (const f of p.frames) {
        const pose = pipe.process(f.raw, f.t, w, h), dt = last === null ? 0 : Math.min(200, f.t - last); last = f.t;
        if (!pose || !pose.view || pose.view.view === null || C.front(pose) || C.position(pose) || !C.good(pose)) continue;
        const L = pose.landmarks, g = k => L[P[k]], mid = (a, b) => { const v = [g(a), g(b)].filter(q => q && isVisible(q)); return v.length ? [v.reduce((s, q) => s + q.x, 0) / v.length * w, v.reduce((s, q) => s + q.y, 0) / v.length * h] : null; };
        const s = mid('LEFT_SHOULDER', 'RIGHT_SHOULDER'), hip = mid('LEFT_HIP', 'RIGHT_HIP'); if (!s || !hip) continue;
        const el = ['LEFT_ELBOW', 'RIGHT_ELBOW'].map(g).filter(q => q && q.visibility >= 0.5); if (!el.length) continue;
        const both = isVisible(g('LEFT_SHOULDER')) && isVisible(g('RIGHT_SHOULDER')), sw = both ? Math.abs(g('LEFT_SHOULDER').x - g('RIGHT_SHOULDER').x) * w : 0;
        const body = Math.max(Math.hypot(s[0] - hip[0], s[1] - hip[1]), 1.25 * sw), e = (Math.max(...el.map(q => q.y)) * h - s[1]) / body;
        on += dt; if (e < 0.35) low += dt; bins[Math.max(0, Math.min(N - 1, Math.floor((e + 0.3) / 0.1)))] += dt;
    }
    ms += on; if (low > 500) per.push([n.replace('.json', ''), '計時', (on / 1000).toFixed(1), '其中趴低', (low / 1000).toFixed(1)]);
}
console.log(KEY, SIDE, '現在會計時', (ms / 1000).toFixed(1), '秒：', bins.map((b, i) => (-0.3 + i * 0.1).toFixed(1) + ':' + (b / 1000).toFixed(1)).join(' '));
if (LIST) for (const r of per.slice(0, 40)) console.log(' ', r.join(' '));
