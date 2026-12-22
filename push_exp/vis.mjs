// 原始點和處理過的點，手腕、肩膀看得到的格子差多少
import { readFile } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, ...FILES] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording, analyzeRecording } = await at('js/data/replay-core.js'); const { PressCounter } = await at('js/analysis/press-count.js');
for (const FILE of FILES) { const p = parseRecording(await readFile(FILE, 'utf8')), m = p.meta, got = []; const orig = PressCounter.prototype.update;
 PressCounter.prototype.update = function (lm, t) { got.push(lm ? [11, 12, 15, 16].map(i => lm[i] && [lm[i].visibility, lm[i].x, lm[i].y, lm[i].visible]) : null); return orig.call(this, lm, t); };
 await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' }); PressCounter.prototype.update = orig;
 const c = { n: got.length, null: 0, rawW: 0, procW: 0, rawS: 0, procS: 0 }; const ex = [];
 p.frames.forEach((f, i) => { const g = got[i]; if (!g) { c.null++; if (f.raw) c.nullButRaw = (c.nullButRaw || 0) + 1; return; } const r = [11, 12, 15, 16].map(k => f.raw[k]); const ok = v => v >= .65; const near = (x, y) => x >= -.1 && x <= 1.1 && y >= -.1 && y <= 1.1;
  const rw = [2, 3].some(k => ok(r[k].visibility) && near(r[k].x, r[k].y)), pw = [2, 3].some(k => ok(g[k][0]) && near(g[k][1], g[k][2])); if (!rw) c.rawW++; if (!pw) c.procW++; if (!ok(r[0].visibility) || !ok(r[1].visibility)) c.rawS++; if (!ok(g[0][0]) || !ok(g[1][0])) c.procS++; if (rw !== pw && ex.length < 3) ex.push([i, r.map(q => q.visibility.toFixed(2)).join('/'), g.map(q => q[0].toFixed(2)).join('/')].join(' ')); });
 console.log(FILE.split('/').at(-1), JSON.stringify(c), ex.join(' | ')); }
