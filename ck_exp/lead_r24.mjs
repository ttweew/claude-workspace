// 沒調過的考題：REHAB24-6 的弓箭步標了哪隻腳在前。node lead_r24.mjs <專案> <rehab24 資料夾>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readFileSync, existsSync } from 'node:fs';
const [W, D] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { seesOcclusion, keyOfFile } = await imp('js/ai/models.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js'), { hipPoints } = await imp('js/analysis/front-count.js'), { P } = await imp('js/skeleton/landmarks.js');
const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
const rows = readFileSync(join(D, 'raw/Segmentation.csv'), 'utf8').trim().split(/\r?\n/).map(l => l.split(';')), head = rows.shift(), col = k => head.indexOf(k);
const truth = rows.filter(r => r[col('exercise_id')] === '5').map(r => ({ video: r[0], first: +r[col('first_frame')], last: +r[col('last_frame')], lead: /left/.test(r[col('exercise_subtype')]) ? 'LEFT' : 'RIGHT', person: r[col('person_id')] }));
const c = {}, bump = (g, n, i) => { ((c[g] ??= {})[n] ??= [0, 0, 0])[i]++; }; const wrong = [];
for (const s of JSON.parse(readFileSync(join(D, 'sets.json'))).filter(s => s.exercise === 5)) {
    const file = join(D, 'rec', s.name + '.json'); if (!existsSync(file)) { console.log('沒有', s.name); continue; }
    const rec = parseRecording(readFileSync(file, 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker('lunge'), poses = []; pipe.nearByFacing = !seesOcclusion(keyOfFile(rec.meta.model));
    for (const g of rec.frames) { const p = pipe.process(g.raw, g.t, rec.meta.videoWidth, rec.meta.videoHeight); t.update(p, g.t); const h = p && hipPoints(p.landmarks), leg = t.counter.front.leg; if (!h || !(leg > 0)) continue;
        const at = k => p.landmarks[P[k]], ar = p.width / p.height, back = at('LEFT_SHOULDER').x >= at('RIGHT_SHOULDER').x ? 1 : -1;
        poses.push({ t: g.t, y: h.hip, view: p.view.view, v: (at('RIGHT_KNEE').y - at('LEFT_KNEE').y) / leg + (p.view.view === 'front' ? (at('LEFT_ANKLE').y - at('RIGHT_ANKLE').y) * back / leg : (at('LEFT_ANKLE').x - at('RIGHT_ANKLE').x) * ar * (p.view.facing || 0) / leg) }); }
    for (const r of t.items) {
        const mid = s.from + (r.start + r.end) / 2 * 30, hit = truth.find(q => q.video === s.video && q.first <= mid && q.last >= mid); if (!hit) continue;
        const own = poses.filter(q => q.t >= r.start * 1000 && q.t <= r.end * 1000), before = poses.filter(q => q.t >= r.start * 1000 - 800 && q.t <= r.start * 1000 + 150); if (!own.length || !before.length) continue;
        const top = Math.min(...before.map(q => q.y)), low = Math.max(...own.map(q => q.y)), deep = own.filter(q => q.y > top + (low - top) * 0.6), v = med(deep.map(q => q.v)), now = v > 0 ? 'LEFT' : v < 0 ? 'RIGHT' : null;
        const g = deep.filter(q => q.view === 'front').length * 2 > deep.length ? '正面' : '側面';
        for (const [n, l] of [['網站', r.lead]]) bump(g, n, !l ? 2 : l === hit.lead ? 0 : 1);
        if (now !== hit.lead) wrong.push(s.name + ' ' + r.start.toFixed(1) + ' 秒 真的 ' + hit.lead + ' 看成 ' + now + ' ' + v.toFixed(2) + ' ' + g);
    }
}
for (const g in c) for (const n in c[g]) { const [a, b, x] = c[g][n], all = a + b + x; console.log(g, n, '對', a, '錯', b, '不知道', x, '／', all, (a / all * 100).toFixed(1) + '%'); }
console.log('看錯的', wrong.length); console.log(wrong.slice(0, 40).join('\n'));
