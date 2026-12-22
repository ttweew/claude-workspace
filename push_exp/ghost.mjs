import { readFile, readdir } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, REC, RE] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording, analyzeRecording } = await at('js/data/replay-core.js'); const { PressCounter } = await at('js/analysis/press-count.js');
const sum = {}; const worst = []; for (const f of (await readdir(REC)).filter(f => new RegExp(RE).test(f))) { let p; try { p = parseRecording(await readFile(join(REC, f), 'utf8')); } catch { continue; } const m = p.meta; let nul = 0, raw = 0, i = 0; const orig = PressCounter.prototype.update;
  PressCounter.prototype.update = function (lm, t) { const r = p.frames[i++]; if (r && r.raw) { raw++; if (!lm) nul++; } return orig.call(this, lm, t); }; await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' }); PressCounter.prototype.update = orig;
  const k = (/_(front|side|diagonal)_/.exec(f)?.[1] || 'mmfit') + f.slice(-6, -5); sum[k] ??= [0, 0]; sum[k][0] += nul; sum[k][1] += raw; if (nul / raw > .15) worst.push(`${f} ${Math.round(nul / raw * 100)}%`); }
for (const [k, [a, b]] of Object.entries(sum)) console.log(k, `有骨架但被擋掉 ${a}/${b} = ${(a / b * 100).toFixed(1)}%`); console.log(worst.join('  '));
