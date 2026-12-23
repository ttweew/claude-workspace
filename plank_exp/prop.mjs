// 真人的伏地挺身：撐在上面（肩膀的高度 ≥ 0.9）當「撐著」、最低點（≤ 0.45）當「趴低」，用新的規則判對幾成。node prop.mjs <專案> <資料夾> <關鍵字> <A|B>
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A'] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { P, isVisible } = await imp('js/skeleton/landmarks.js');
const { PressCounter } = await imp('js/analysis/press-count.js'), { propHeight, propLimit } = await imp('js/analysis/prop.js');
const q = (a, p) => a.length ? [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * p)].toFixed(2) : ' -- ';
function oldHeight(pose) {
    const L = pose.landmarks, w = pose.width, h = pose.height, pick = (part, least) => ['LEFT_', 'RIGHT_'].map(s => L[P[s + part]]).filter(p => p && p.visibility >= least);
    const mean = v => v.length ? { x: v.reduce((s, p) => s + p.x, 0) / v.length * w, y: v.reduce((s, p) => s + p.y, 0) / v.length * h } : null;
    const sh = pick('SHOULDER', 0.65), s = mean(sh), hip = mean(pick('HIP', 0.65)), el = mean(pick('ELBOW', 0.5)); if (!s || !hip || !el) return null;
    const body = Math.max(Math.hypot(s.x - hip.x, s.y - hip.y), sh.length === 2 ? 1.25 * Math.abs(sh[0].x - sh[1].x) * w : 0);
    return body > 0 ? (el.y - s.y) / body : null;
}
export const limit = (ratio, a = 0.35, b = 0.5) => a + (b - a) * Math.min(1, Math.max(0, ((ratio ?? 0) - 0.2) / 0.3));
const names = ['側 <0.2', '斜 0.2～0.3', '斜 0.3～0.45', '正 >0.45'], cat = r => r < 0.2 ? 0 : r < 0.3 ? 1 : r < 0.45 ? 2 : 3, T = names.map(() => ({ up: [], low: [], upOk: 0, lowOk: 0 }));
for (const n of (await readdir(REC)).filter(n => n.includes(KEY) && n.endsWith('_' + SIDE + '.json')).sort()) {
    const p = parseRecording(await readFile(join(REC, n), 'utf8')), m = p.meta, pipe = new PosePipeline(), pc = new PressCounter(), w = m.videoWidth, h = m.videoHeight;
    for (const f of p.frames) {
        const pose = pipe.process(f.raw, f.t, w, h), out = pc.update(pose ? pose.landmarks : null, f.t, w / h);
        if (!pose || out.ratio === null || !out.posed || !pose.view || pose.view.ratio === null) continue;
        const e = propHeight(pose); if (e === null) continue; const t = T[cat(pose.view.ratio)], ok = e >= propLimit(pose.view.ratio);
        if (out.ratio >= 0.9) { t.up.push(e); t.upOk += ok; } else if (out.ratio <= 0.45) { t.low.push(e); t.lowOk += !ok; }
    }
}
console.log(KEY, SIDE);
T.forEach((t, i) => t.up.length + t.low.length > 100 && console.log(names[i].padEnd(12), '撐著', String(t.up.length).padStart(6), '格 1%/10%/50%', q(t.up, .01), q(t.up, .1), q(t.up, .5), '判對', (100 * t.upOk / t.up.length).toFixed(1) + '%', '｜趴低', String(t.low.length).padStart(5), '格 50%/90%/99%', q(t.low, .5), q(t.low, .9), q(t.low, .99), '判對', t.low.length ? (100 * t.lowOk / t.low.length).toFixed(1) + '%' : '--'));
{ const s = k => T.reduce((a, t) => a + (k === 'up' ? t.up.length : k === 'low' ? t.low.length : t[k]), 0); console.log('合計 撐著', s('upOk') + '／' + s('up'), (100 * s('upOk') / s('up')).toFixed(1) + '%', '趴低', s('lowOk') + '／' + s('low'), (100 * s('lowOk') / s('low')).toFixed(1) + '%'); }
