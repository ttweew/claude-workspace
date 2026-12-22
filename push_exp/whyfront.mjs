// 側面、斜側面的組裡，只數次數的那幾下，那段時間每一格：正面的比例、手肘量得到的比例、趴著（夾角）的比例、手肘最小角度
import { readFile, readdir } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, S, SIDE] = process.argv.slice(2), REC = S + '/datasets/mmfit/rec', at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording, analyzeRecording, VIEW_CODES } = await at('js/data/replay-core.js'); const { PushupCounter } = await at('js/analysis/pushup.js'); const { clearerAngle } = await at('js/analysis/reps.js');
const orig = PushupCounter.prototype.update; let log = [];
PushupCounter.prototype.update = function (pose, t) { const c = this.config; const a = pose ? clearerAngle(pose, { side: this.side }, 'ELBOW') : null; log.push({ t: t / 1000, v: pose ? pose.view.view : null, a, off: pose ? c.position(pose) !== null : null }); return orig.call(this, pose, t); };
const sum = {};
for (const f of (await readdir(REC)).filter(f => new RegExp(`^w\\d{2}_pushups_\\d+_${SIDE}\\.json$`).test(f)).sort()) { log = []; const p = parseRecording(await readFile(join(REC, f), 'utf8')), m = p.meta; const r = await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' });
  const c = {}; for (const v of r.view) { const x = VIEW_CODES[v]; if (x) c[x] = (c[x] || 0) + 1; } const main = Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; if (main === 'front') continue; const list = r.reps.filter(x => x.front); if (!list.length) continue;
  const line = list.map(x => { const w = log.filter(q => q.t >= x.start && q.t <= x.end), n = w.length, k = g => w.filter(g).length / n; const mn = Math.min(...w.filter(q => q.a !== null).map(q => q.a)); const why = k(q => q.v === 'front') > .3 ? '正面' : k(q => q.off) > .3 ? '不算趴著' : k(q => q.a === null) > .3 ? '手肘量不到' : mn > 120 ? '手肘沒到120' : '其他'; sum[why] = (sum[why] || 0) + 1; return `${why}(正${Math.round(k(q => q.v === 'front') * 100)} 斜${Math.round(k(q => q.v === 'oblique') * 100)} 沒趴${Math.round(k(q => q.off) * 100)} 無肘${Math.round(k(q => q.a === null) * 100)} 最小${Math.round(mn)})`; });
  console.log(f, main, `${list.length}/${r.reps.length}`, line.slice(0, 3).join(' ')); }
console.log(SIDE, JSON.stringify(sum));
