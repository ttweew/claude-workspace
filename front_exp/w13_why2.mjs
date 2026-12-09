// 每一下的最低點：兩次站直（> 0.92）之間的最低 q；最低點沒低於 0.80 的就沒算到
const [root, file] = process.argv.slice(2);
const { readFile } = await import('node:fs/promises');
const { parseRecording } = await import(root + '/js/data/replay-core.js');
const { hipHeights } = await import(root + '/tools/hip-count.mjs');
const h = hipHeights(parseRecording(await readFile(file, 'utf8')).frames);
const s = h.map((v, i) => { if (v === null) return null; const w = h.slice(Math.max(0, i - 2), i + 3).filter(x => x !== null); return w.reduce((a, b) => a + b, 0) / w.length; });
const sorted = s.filter(x => x !== null).sort((a, b) => a - b), h0 = sorted[Math.floor(sorted.length * 0.95)];
const mins = []; let m = null;
for (const v of s) { if (v === null) continue; const q = v / h0; if (q > 0.92) { if (m !== null && m < 0.92) mins.push(m); m = null; } else m = m === null ? q : Math.min(m, q); }
console.log(file.split('/').pop(), '每一下最低（站直之間）:', mins.map(x => x.toFixed(2)).join(' '), '| 沒低於 0.80:', mins.filter(x => x >= 0.8).length);
