// REHAB24-6（臉看得到、我們的 AI 算的骨架）會觸發幾次重新找人。node trig24.mjs <資料夾>
import { readFileSync, existsSync } from 'node:fs'; import { join } from 'node:path'; import { Refind } from './refind_core.mjs';
const D = process.argv[2], sets = JSON.parse(readFileSync(join(D, 'sets.json'), 'utf8')), W = { 3: 'pushup', 5: 'lunge', 6: 'squat' }, tot = {};
for (const s of sets) { const wk = W[s.exercise]; const f = join(D, 'rec', s.name + '.json'); if (!wk || !existsSync(f)) continue; const j = JSON.parse(readFileSync(f, 'utf8')), g = new Refind(); let hit = 0, sec = 0; j.frames.forEach((fr, i) => { const l = Array.isArray(fr) ? fr : fr.landmarks; const t = i * 1000 / 30; sec = t / 1000; if (g.take(l && l.map(p => ({ visibility: p[3] })), t, wk)) hit++; }); const k = tot[wk + ' ' + s.view] ||= { 段: 0, 分鐘: 0, 觸發段: 0, 次: 0 }; k.段++; k.分鐘 += sec / 60; k.觸發段 += hit > 0; k.次 += hit; if (hit) console.log(s.name, wk, s.view, hit); }
console.table(tot);
