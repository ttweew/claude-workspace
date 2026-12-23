// 選「棒式」時，MM-Fit 真人休息、走動、趴下去準備、起身的片段會算出幾次、幾秒。node rest_time.mjs <專案> <資料夾> <A|B> [關鍵字]
import { readFile, readdir } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, REC, SIDE, KEY = ''] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
let n = 0, holds = 0, sec = 0, front = 0, total = 0; const list = [];
for (const f of (await readdir(REC)).filter(x => x.includes(KEY) && x.endsWith('_' + SIDE + '.json')).sort()) {
    const p = parseRecording(await readFile(join(REC, f), 'utf8')), m = p.meta, pipe = new PosePipeline(), t = new WorkoutTracker('plank');
    for (const x of p.frames) t.update(pipe.process(x.raw, x.t, m.videoWidth, m.videoHeight), x.t); t.interrupt();
    n++; total += p.frames.at(-1).t / 1000;
    for (const h of t.items) { holds++; sec += h.seconds; if (h.front) front++; if (h.seconds >= 1) list.push([f.replace('.json', ''), h.seconds.toFixed(1) + '秒', h.front ? '面對' : '', h.kneel ? '跪姿' : ''].join(' ')); }
}
console.log(W.split('/').pop(), SIDE, n, '段', (total / 60).toFixed(1), '分鐘：', holds, '次、共', sec.toFixed(0), '秒，面對手機', front, '次'); for (const l of list.sort((a, b) => parseFloat(b.split(' ')[1]) - parseFloat(a.split(' ')[1])).slice(0, 14)) console.log('  ', l);
