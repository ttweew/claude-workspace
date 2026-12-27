// 組間休息、準備的片段，從「還沒開始數」放：會不會自己開始數（人沒有在做動作）。node restfree.mjs <專案>（規則用環境變數）
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets', [, , W] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js'), { ActivityMeter } = await imp('js/analysis/activity.js');
const MM = [['w00', 'w05', 'w12', 'w13', 'w20'], ['w01', 'w02', 'w03', 'w04'], ['w06', 'w07', 'w08', 'w09', 'w10', 'w11'], ['w14', 'w15', 'w16', 'w17', 'w18', 'w19']];
const models = [0, 1, 2, 3].map(k => JSON.parse(readFileSync(S + '/act_exp/fin3_s1_' + k + '.json', 'utf8'))), clips = new Map(JSON.parse(readFileSync(S + '/rest_run/clips.json', 'utf8')).map(c => [c.name, c]));
let n = 0, reps = 0; const by = {}, list = [];
for (const f of readdirSync(D + '/mmfit_rest/rec').sort()) {
    const m = /^((w\d\d)_(pushups|squats)_(\w+)_\d+)_([AB])\.json$/.exec(f), c = m && clips.get(m[1]); if (!c) continue;
    const p = parseRecording(readFileSync(D + '/mmfit_rest/rec/' + f, 'utf8')), pipe = new PosePipeline(), seg = new AutoSegmenter(); seg.meter = new ActivityMeter(models[MM.findIndex(x => x.includes(m[2]))]);
    // 只放休息的那一段（前後 3 秒是在做動作）
    const [a, b] = [c.rest[0] - c.a, c.rest[1] - c.a]; let first = null;
    for (const q of p.frames) { const r = pipe.process(q.raw, q.t, p.meta.videoWidth, p.meta.videoHeight); if (q.t / 1000 < a || q.t / 1000 > b) continue; seg.update(r, q.t); if (!first && seg.current !== 'free') first = [+(q.t / 1000).toFixed(1), seg.current]; }
    n++; if (first) { by[first[1]] = (by[first[1]] || 0) + 1; const k = seg.done().map(s => s.workout + s.items.length).join('+'); list.push(m[1] + m[5] + ' ' + first.join(' ') + ' ' + k); }
}
console.log(`休息 ${n} 段，自己開始數的 ${Object.values(by).reduce((x, y) => x + y, 0)} ${JSON.stringify(by)}`); if (process.env.LIST) console.log(list.join('\n'));
