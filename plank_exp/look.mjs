// 真人面對手機：撐著（伏地挺身最高的那一段）、趴著休息、準備、起身，每一格量幾個數字
// node look.mjs <專案> <錄製檔資料夾> <名字開頭> [A|B]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, KEY, SIDE = 'A'] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { P, isVisible } = await imp('js/skeleton/landmarks.js');
const { bodyTilt } = await imp('js/analysis/reps.js');
const q = (a, p) => a.length ? [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * p)] : null, f2 = v => v === null || v === undefined || Number.isNaN(v) ? ' --- ' : v.toFixed(2).padStart(5);
const names = (await readdir(REC)).filter(n => n.includes(KEY) && n.endsWith('_' + SIDE + '.json')).sort();
for (const n of names) {
    const p = parseRecording(await readFile(join(REC, n), 'utf8')), m = p.meta, pipe = new PosePipeline(), rows = [];
    let all = 0, fr = 0;
    for (const fme of p.frames) {
        const pose = pipe.process(fme.raw, fme.t, m.videoWidth, m.videoHeight); all++;
        if (!pose || !pose.view || !(pose.view.ratio > 0.45)) continue; fr++;
        const L = pose.landmarks, w = m.videoWidth, h = m.videoHeight, g = k => L[P[k]], ok = (k, v = 0.5) => g(k) && g(k).visibility >= v;
        if (!isVisible(g('LEFT_SHOULDER')) || !isVisible(g('RIGHT_SHOULDER'))) continue;
        const sw = Math.abs(g('LEFT_SHOULDER').x - g('RIGHT_SHOULDER').x) * w; if (sw < 5) continue;
        const mean = keys => { const v = keys.filter(k => ok(k)).map(k => g(k).y * h); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; };
        const s = mean(['LEFT_SHOULDER', 'RIGHT_SHOULDER']), y = part => (mean(['LEFT_' + part, 'RIGHT_' + part]) - s) / sw;
        rows.push({ t: fme.t, e: y('ELBOW'), w: y('WRIST'), hip: y('HIP'), k: y('KNEE'), a: y('ANKLE'), ratio: pose.view.ratio });
    }
    if (fr < 15) continue;
    const show = k => ['0.1', '0.5', '0.9'].map(x => f2(q(rows.map(r => r[k]).filter(Number.isFinite), +x))).join('/');
    console.log(n.replace('.json', '').padEnd(34), String(all).padStart(5), String(fr).padStart(5), '肘', show('e'), '腕', show('w'), '髖', show('hip'), '膝', show('k'), '踝', show('a'), '比', show('ratio'));
}
