// 面對手機的計次裡面在想什麼：node fdbg.mjs <專案> <檔案> <從幾秒> <到幾秒>
import { readFileSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [W, f, from = 0, to = 999] = process.argv.slice(2), imp = p => import(pathToFileURL(join(W, p)).href);
const { FrontCounter } = await imp('js/analysis/front-count.js'), { parseRecording, analyzeRecording } = await imp('js/data/replay-core.js');
const jm = FrontCounter.prototype.jumped; if (jm) FrontCounter.prototype.jumped = function (n, t) { const was = this.top, o = jm.call(this, n, t); if (was && !this.top) console.log('   ⟲', (t / 1000).toFixed(2), '從頭找，屁股', n.hip.toFixed(3)); return o; };
const old = FrontCounter.prototype.update; let last = -1; const r2 = v => v == null ? '—' : (+v).toFixed(3);
const step = FrontCounter.prototype.step; FrontCounter.prototype.step = function (row) { const had = !!this.low, away = had && row.t - this.low.start > 12000; const rep = step.call(this, row); if (had && !this.low && !rep) console.log('   ✗', (row.t / 1000).toFixed(2), away ? '超過 12 秒' : '回來了但是不算（moved 或太短）'); return rep; };
FrontCounter.prototype.update = function (l, t, a) { const o = old.call(this, l, t, a), s = t / 1000; if (o.rep) console.log('   ★ 算一下', (o.rep.start / 1000).toFixed(2), '→', (o.rep.end / 1000).toFixed(2));
  if (s >= +from && s <= +to && s - last >= 0.25) { last = s; const row = this.track[this.track.length - 1]; console.log(s.toFixed(2), l ? '有人' : '沒人', 'hip', row ? r2(row.hip) : '—', 'row.leg', row ? r2(row.leg) : '—', 'torso', row ? r2(row.torso) : '—', '｜腿長', r2(this.leg), '最直', this.tall ? r2(this.tall.leg) : '—', 'top', this.top ? r2(this.top.y) : '—', 'low', this.low ? r2(this.low.y) + ' 從 ' + (this.low.start / 1000).toFixed(1) : '—', row && row.still ? '不動' : ''); } return o; };
const p = parseRecording(readFileSync(f, 'utf8')); await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: p.meta.workout });
