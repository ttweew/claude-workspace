// 還沒開始數（自由模式）、正在準備：組前面 12～20 秒走過來、趴下去，會不會先認成別的動作。node lead.mjs <專案> <模型前面的檔名>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets', [, , W, MODELS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js'), { ActivityMeter } = await imp('js/analysis/activity.js');
const MM = [['w00', 'w05', 'w12', 'w13', 'w20'], ['w01', 'w02', 'w03', 'w04'], ['w06', 'w07', 'w08', 'w09', 'w10', 'w11'], ['w14', 'w15', 'w16', 'w17', 'w18', 'w19']], EX = { pushups: 'pushup', squats: 'squat' };
const models = MODELS && MODELS !== '-' ? [0, 1, 2, 3].map(k => JSON.parse(readFileSync(MODELS + k + '.json', 'utf8'))) : null, clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c])), r = {};
for (const f of readdirSync(D + '/mmfit_rest/rec').sort()) { const m = /^((w\d\d)_(pushups|squats)_(lead|before|rest)_\d+)_([AB])\.json$/.exec(f), c = m && clips.get(m[1]); if (!c) continue;
    const p = parseRecording(readFileSync(D + '/mmfit_rest/rec/' + f, 'utf8')), pipe = new PosePipeline(), seg = new AutoSegmenter(), end = c.rest[1] - c.a; if (models) seg.meter = new ActivityMeter(models[MM.findIndex(q => q.includes(m[2]))]); const sw = []; let cur = 'free';
    for (const q of p.frames) { seg.update(pipe.process(q.raw, q.t, p.meta.videoWidth, p.meta.videoHeight), q.t); if (seg.current !== cur) { cur = seg.current; sw.push([q.t / 1000 - end, cur]); } }
    const k = (m[5] === 'A' ? 'MediaPipe ' : 'YOLO ') + EX[m[3]], o = r[k] ??= { n: 0, wrong: {}, names: [] }; o.n++; const bad = sw.find(x => x[0] < 0 && x[1] !== EX[m[3]]); if (bad) { o.wrong[bad[1]] = (o.wrong[bad[1]] || 0) + 1; o.names.push(m[1].slice(0, 22) + '@' + bad[0].toFixed(0)); } }
for (const [k, o] of Object.entries(r)) console.log(k, o.n, '段，先認成別的', JSON.stringify(o.wrong), o.names.slice(0, 5).join(' '));
