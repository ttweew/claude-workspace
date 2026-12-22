// 一組錄影：肩膀單獨數到的每一下（S）和網站數到的每一下（R）排在一起看：node why.mjs <專案> <錄製檔>
import { readFile } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, FILE] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording, analyzeRecording } = await at('js/data/replay-core.js'); const { PressCounter } = await at('js/analysis/press-count.js');
const p = parseRecording(await readFile(FILE, 'utf8')), m = p.meta;
const orig = PressCounter.prototype.update, S = []; let lost = 0, notPosed = 0, n = 0; PressCounter.prototype.update = function (lm, t) { const o = orig.call(this, lm, t); n++; if (o.ratio === null) lost++; else if (!o.posed) notPosed++; if (o.rep) S.push(['S', o.rep.start / 1000, o.rep.end / 1000, 'low ' + o.rep.minRatio.toFixed(2)]); return o; };
const r = await analyzeRecording(p, m.videoWidth, m.videoHeight, { workout: 'pushup' });
const rows = [...S, ...r.reps.map(x => ['R', x.start, x.end, x.front ? '只數' : Math.round(x.min) + '° ' + x.depth])].sort((a, b) => a[2] - b[2]);
console.log(FILE.split('/').at(-1), 'S', S.length, 'R', r.reps.length, 'frames', n, '量不到', lost, '不在地上', notPosed); console.log(rows.map(x => `${x[0]} ${x[1].toFixed(2)}~${x[2].toFixed(2)} ${x[3]}`).join('\n'));
