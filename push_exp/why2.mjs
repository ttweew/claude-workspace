// 肩膀那邊每次「回來了」為什麼沒算：重寫一份判斷，印出原因
import { readFile } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, FILE, from = '0', to = '99'] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording, analyzeRecording } = await at('js/data/replay-core.js'); const { PressCounter, PRESS, onFloor } = await at('js/analysis/press-count.js');
const p = parseRecording(await readFile(FILE, 'utf8')), m = p.meta, range = l => Math.max(...l) - Math.min(...l);
const orig = PressCounter.prototype.update; const log = []; let last = -1;
PressCounter.prototype.update = function (lm, t) { const low = this.low, top = this.top && { ...this.top }; const o = orig.call(this, lm, t); const h0 = this.fullHeight();
  if (low && !this.low) { const part = this.track.filter(x => x.t >= low.start); log.push(`${(t / 1000).toFixed(2)} 回來 ${(low.start / 1000).toFixed(2)}~${(t / 1000).toFixed(2)} 算=${!!o.rep} ms${Math.round(t - low.start)} 手${(range(part.map(x => x.wrist)) / range(part.map(x => x.shoulder))).toFixed(2)} 地上${onFloor(part, h0)} low${(low.h / h0).toFixed(2)} h0 ${h0.toFixed(3)}`); }
  if (t / 1000 >= Number(from) && t / 1000 <= Number(to) && t - last >= 130) { last = t; log.push(`  ${(t / 1000).toFixed(2)} ratio ${o.ratio === null ? '—' : o.ratio.toFixed(2)} posed ${o.posed ? 1 : 0} low ${this.low ? (this.low.h / h0).toFixed(2) : '-'} top ${this.top ? (this.top.h / h0).toFixed(2) : '-'}`); }
  return o; };
await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' }); console.log(FILE.split('/').at(-1)); console.log(log.join('\n'));
