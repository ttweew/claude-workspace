// 真人的弓箭步：前 6 下裡，左右腳各看到 3 下了沒（體檢第 3 項做完 6 下會不會停住）。node lead6.mjs <專案> <骨架資料夾> <名字裡有>
import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { readdirSync, readFileSync } from 'node:fs';
const [W, dir, key] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { seesOcclusion, keyOfFile } = await imp('js/ai/models.js'); const { WorkoutTracker } = await imp('js/analysis/tracker.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { parseRecording } = await imp('js/data/replay-core.js'), { sidesOf } = await imp('js/analysis/sides.js');
const tally = {}; let sets = 0, missed = 0;
for (const f of readdirSync(dir).filter(n => n.includes(key) && n.endsWith(process.env.END || '_A.json'))) {
    const rec = parseRecording(readFileSync(join(dir, f), 'utf8')), pipe = new PosePipeline(), t = new WorkoutTracker('lunge');
    pipe.nearByFacing = !seesOcclusion(keyOfFile(rec.meta.model));
    for (const g of rec.frames) t.update(pipe.process(g.raw, g.t, rec.meta.videoWidth, rec.meta.videoHeight), g.t);
    if (t.items.length < 6) continue;
    sets++; missed += t.counter.misses.length;
    const six = t.items.slice(0, 6), l = six.filter(r => r.lead === 'LEFT').length, r = six.filter(r => r.lead === 'RIGHT').length, n = six.length - l - r;
    const k = (six.some(x => x.front) ? '正面 ' : '側面 ') + [l, r].sort((a, b) => b - a).join('＋') + (n ? '，看不出 ' + n : '');
    tally[k] = (tally[k] || 0) + 1;
    if (!sidesOf(six)) { let at = null; for (let i = 7; i <= t.items.length && !at; i++) if (sidesOf(t.items.slice(0, i))) at = i; console.log(f, six.map(x => (x.lead || '－')[0]).join(''), '→', t.items.map(x => (x.lead || '－')[0]).join(''), at ? '第 ' + at + ' 下才夠' : '一直不夠'); }
}
console.log(sets, '組，太淺沒算', missed, JSON.stringify(tally));
