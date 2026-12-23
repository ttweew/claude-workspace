// 真人的每一下：下去幾秒、上來幾秒、最高點伸多直、上身多直（公開資料的錄製檔，網站同一套計次）→ 一行一下
// 用法：node reps.mjs <專案> <輸出.jsonl> <第幾份/共幾份>
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const [root, out, part = '0/1'] = process.argv.slice(2), [mine, of] = part.split('/').map(Number);
const at = p => import(pathToFileURL(root + '/' + p).href);
const { parseRecording } = await at('js/data/replay-core.js');
const { PosePipeline } = await at('js/skeleton/pipeline.js');
const { WorkoutTracker } = await at('js/analysis/tracker.js');
const { seesOcclusion, keyOfFile } = await at('js/ai/models.js');
const { bodyTilt } = await at('js/analysis/reps.js');
const { frontLeg } = await at('js/analysis/form.js');
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/datasets';
const files = [];
for (const [set, dir] of [['mendeley', S + '/mendeley/rec'], ['mmfit', S + '/mmfit/rec'], ['mmfit', S + '/mmfit/rec2']]) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) if (/\.json$/.test(f) && !/_run\.json$/.test(f)) files.push([set, dir + '/' + f]);
}
const w = fs.createWriteStream(out); let n = 0;
for (const [set, file] of files.filter((_, i) => i % of === mine)) {
    let p; try { p = parseRecording(fs.readFileSync(file, 'utf8')); } catch (e) { continue; }
    const m = p.meta, name = path.basename(file), workout = m.workout;
    if (!['squat', 'pushup', 'lunge'].includes(workout)) continue;
    const pipe = new PosePipeline(), tr = new WorkoutTracker(workout);
    pipe.nearByFacing = !seesOcclusion(keyOfFile(m.model));
    const track = [];
    for (const f of p.frames) {
        const pose = pipe.process(f.raw, f.t, m.videoWidth, m.videoHeight);
        const r = tr.update(pose, f.t);
        if (pose) track.push({ t: f.t / 1000, v: r.count ? r.count.value : null, lean: 90 - (bodyTilt(pose.landmarks, pose.width, pose.height) ?? NaN), front: pose.view.view === 'front' ? null : frontLeg(pose, pose.view.facing), knees: [pose.angles.LEFT_KNEE, pose.angles.RIGHT_KNEE] });
    }
    tr.items.forEach((it, i) => {
        const next = tr.items[i + 1], top = track.filter(x => x.t >= it.end && x.t <= (next ? next.start : it.end + 1.5) && x.v !== null);
        const during = track.filter(x => x.t >= it.start && x.t <= it.end), votes = { LEFT: 0, RIGHT: 0 };
        if (workout === 'lunge') for (const x of during) if (x.front) votes[x.front]++;
        w.write(JSON.stringify({ set, name, leg: workout === 'lunge' ? votes : undefined, model: m.model, workout, n: it.n, front: !!it.front, oblique: !!it.oblique, down: +(it.bottom - it.start).toFixed(3), up: +(it.end - it.bottom).toFixed(3), min: it.min && Math.round(it.min), depth: it.depth, errors: it.errors, side: it.side || null, gap: next ? +(next.start - it.end).toFixed(2) : null,
            top: top.length ? Math.round(Math.max(...top.map(x => x.v))) : null, lean: top.length ? Math.round(Math.min(...top.filter(x => Number.isFinite(x.lean)).map(x => Math.abs(x.lean)))) : null }) + '\n');
        n++;
    });
}
w.end(() => console.log(files.length, '個檔', n, '下'));
