// 面對手機、手撐在地上（onFloor）、沒有站著：手肘比肩膀低幾個肩寬，分幾格的分布。node floor.mjs <專案> <資料夾> <關鍵字> <A|B>
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A', LIST = ''] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { P, isVisible } = await imp('js/skeleton/landmarks.js');
const { pressPoints, onFloor } = await imp('js/analysis/press-count.js');
const bins = Array(16).fill(0), perFile = []; let ms = 0;
for (const n of (await readdir(REC)).filter(n => n.includes(KEY) && n.endsWith('_' + SIDE + '.json')).sort()) {
    const p = parseRecording(await readFile(join(REC, n), 'utf8')), m = p.meta, pipe = new PosePipeline(), w = m.videoWidth, h = m.videoHeight; let last = null, on = 0, up = 0; const es = [];
    for (const f of p.frames) {
        const pose = pipe.process(f.raw, f.t, w, h), dt = last === null ? 0 : Math.min(200, f.t - last); last = f.t;
        if (!pose || !pose.view || !(pose.view.ratio > 0.45 || (pose.near && pose.view.view === 'front'))) continue;
        const L = pose.landmarks, g = k => L[P[k]], ls = g('LEFT_SHOULDER'), rs = g('RIGHT_SHOULDER'), lh = g('LEFT_HIP'), rh = g('RIGHT_HIP');
        if (![ls, rs].every(isVisible)) continue;
        const sw = Math.abs(ls.x - rs.x) * w, s = (ls.y + rs.y) / 2 * h; if (sw < 5) continue;
        const hip = [lh, rh].every(isVisible) ? ((lh.y + rh.y) / 2 * h - s) / sw : null; if (hip !== null && hip >= 1) continue;
        const now = pressPoints(L, w / h); if (!now || !(now.height > 0) || !onFloor([{ ...now, t: f.t }], now.height)) continue;
        const el = [g('LEFT_ELBOW'), g('RIGHT_ELBOW')].filter(q => q && q.visibility >= 0.5); if (!el.length) continue;
        const e = (el.reduce((a, q) => a + q.y, 0) / el.length * h - s) / sw; es.push(e); on += dt; if (e >= 0.55) up += dt;
        bins[Math.max(0, Math.min(15, Math.floor((e + 0.4) / 0.1)))] += dt;
    }
    if (on > 300) perFile.push([n.replace('.json', ''), (on / 1000).toFixed(1), (up / 1000).toFixed(1), p.frames.length]); ms += on;
}
console.log(KEY, SIDE, '面對手機手撐地上共', (ms / 1000).toFixed(1), '秒；手肘比肩膀低幾個肩寬 → 秒');
console.log(bins.map((b, i) => (-0.4 + i * 0.1).toFixed(1) + ':' + (b / 1000).toFixed(1)).join('  '));
if (LIST) for (const r of perFile) console.log(r.join('  '));
