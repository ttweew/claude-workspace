import { readFile } from 'node:fs/promises'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, FILE] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { propHeight } = await imp('js/analysis/prop.js'), { P } = await imp('js/skeleton/landmarks.js');
const p = parseRecording(await readFile(FILE, 'utf8')), m = p.meta, pipe = new PosePipeline(), t = new WorkoutTracker('plank'); let i = 0;
for (const x of p.frames) { const pose = pipe.process(x.raw, x.t, m.videoWidth, m.videoHeight), o = t.update(pose, x.t); if (i++ % 15) continue; if (!pose) { console.log((x.t / 1000).toFixed(1), '沒人'); continue; }
    const L = pose.landmarks, y = k => ((L[P['LEFT_' + k]].y + L[P['RIGHT_' + k]].y) / 2).toFixed(2), sw = Math.abs(L[P.LEFT_SHOULDER].x - L[P.RIGHT_SHOULDER].x) * m.videoWidth / m.videoHeight;
    console.log((x.t / 1000).toFixed(1), '比', pose.view.ratio?.toFixed(2), pose.view.view, '撐', propHeight(pose)?.toFixed(2), '肩', y('SHOULDER'), '肘', y('ELBOW'), '腕', y('WRIST'), '髖', y('HIP'), '膝', y('KNEE'), '踝', y('ANKLE'), '肩寬', sw.toFixed(2), '秒', o.count.seconds.toFixed(1), o.count.front ? '面對計時' : '', o.count.flat ? '趴平' : '', o.count.prompt || ''); }
