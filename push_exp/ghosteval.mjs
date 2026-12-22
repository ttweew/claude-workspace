// 真人錄影：真人的骨架被藏起來多少、超大的假骨架畫出來多少：node ghosteval.mjs <專案> <錄製檔資料夾> <檔名規則> [w 列出最嚴重的]
// 真人的大小：這段錄影每一格身體大小（軀幹＋肩寬＋髖寬）的中位數；0.5～1.7 倍算正常的真人、超過 2 倍算超大的假骨架
import { readFile, readdir } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, REC, RE, worstToo] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording } = await at('js/data/replay-core.js'); const { PosePipeline } = await at('js/skeleton/pipeline.js');
const med = v => [...v].sort((a, b) => a - b)[v.length >> 1]; const sum = {}, worst = [];
for (const f of (await readdir(REC)).filter(f => new RegExp(RE).test(f)).sort()) {
    let p; try { p = parseRecording(await readFile(join(REC, f), 'utf8')); } catch { continue; } const m = p.meta, asp = m.videoWidth / m.videoHeight;
    const d = (x, y) => Math.hypot((x.x - y.x) * asp, x.y - y.y), mid = (x, y) => ({ x: (x.x + y.x) / 2, y: (x.y + y.y) / 2 });
    const size = l => d(mid(l[11], l[12]), mid(l[23], l[24])) + d(l[11], l[12]) + d(l[23], l[24]); const sizes = p.frames.map(x => (x.raw ? size(x.raw) : null)), all = sizes.filter(x => x !== null); if (all.length < 20) continue; const base = med(all);
    const pl = new PosePipeline(); let good = 0, hid = 0, big = 0, shown = 0; p.frames.forEach((x, i) => { const o = pl.process(x.raw || null, x.t, m.videoWidth, m.videoHeight); if (sizes[i] === null) return; const r = sizes[i] / base; if (r > .5 && r < 1.7) { good++; if (!o) hid++; } else if (r > 2) { big++; if (o) shown++; } });
    const k = (/_(front|side|diagonal)_/.exec(f)?.[1] || /_(squats|lunges|pushups)_/.exec(f)?.[1] || '全部') + ' ' + (/_([AB])\.json$/.exec(f)?.[1] || ''); sum[k] ??= [0, 0, 0, 0, 0]; [good, hid, big, shown].forEach((v, i) => { sum[k][i] += v; }); sum[k][4]++; if (hid / good > .1) worst.push([hid / good, f]); }
for (const [k, [g, h, b, s, n]] of Object.entries(sum)) console.log(k.padEnd(12), `${n} 段  真人被藏 ${h}/${g} = ${(h / g * 100).toFixed(2)}%  超大的假骨架畫出來 ${s}/${b}`);
if (worstToo) console.log(worst.sort((a, b) => b[0] - a[0]).slice(0, 12).map(([x, f]) => `${f} ${Math.round(x * 100)}%`).join('  '));
