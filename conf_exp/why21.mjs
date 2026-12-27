// 真的深蹲、弓箭步被「手撐在地上」擋掉的：是哪一條說的（桌子 lean、腿平 flat、手比腳踝低、比膝蓋低、比屁股低）
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, readdirSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets', [, , W, OLD] = process.argv, imp = (w, p) => import(pathToFileURL(join(w, p)).href);
const { parseRecording } = await imp(W, 'js/data/replay-core.js'), { PosePipeline } = await imp(W, 'js/skeleton/pipeline.js'), { WorkoutTracker } = await imp(OLD, 'js/analysis/tracker.js'), { pressPoints, onFloor, PRESS } = await imp(W, 'js/analysis/press-count.js');
const files = JSON.parse(readFileSync(S + '/conf_exp/lost.json', 'utf8'));
for (const name of files) {
    const p = parseRecording(readFileSync(D + '/mendeley/rec/' + name, 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), t = new WorkoutTracker('squat'), rows = [];
    for (const f of p.frames) { const r = pipe.process(f.raw, f.t, w, h); t.update(r, f.t); if (!r) continue; const x = pressPoints(r.landmarks, w / h); if (!x || !(x.height > 0)) { rows.push([f.t / 1000, null]); continue; } const b = k => (x.legs[k] === null ? null : (x.wrist - x.legs[k]) / x.height), via = !onFloor([x], x.height) ? '' : x.lean ? '桌子' : x.flat && b('HIP') >= PRESS.HIP ? '腿平' : b('ANKLE') !== null ? '腳踝' : b('KNEE') !== null ? '膝蓋' : '屁股'; const q = r.landmarks; rows.push([f.t / 1000, via, (q[11].y + q[12].y) / 2 - (q[23].y + q[24].y) / 2, q[0].y - (q[11].y + q[12].y) / 2]); }
    for (const it of t.items) { const x = rows.filter(r => r[0] >= it.start && r[0] <= it.end), n = {}; for (const r of x) n[r[1] ?? '量不到'] = (n[r[1] ?? '量不到'] || 0) + 1; const on = x.filter(r => r[1]).length; if (on * 2 > x.length) console.log(name, `${it.start.toFixed(1)}～${it.end.toFixed(1)}`, JSON.stringify(n), '肩膀在屁股上面的格子', x.filter(r => r[2] < 0).length + '/' + x.length, it.front ? '正面數' : ''); }
}
