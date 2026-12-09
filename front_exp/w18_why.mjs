// w18 弓箭步 MediaPipe 只數到 4 下：哪幾格量不到、哪個點沒把握、每一下最低降到幾倍
const [root, file] = process.argv.slice(2);
const { readFile } = await import('node:fs/promises');
const { parseRecording } = await import(root + '/js/data/replay-core.js');
const { hipHeights } = await import(root + '/tools/hip-count.mjs');
const p = parseRecording(await readFile(file, 'utf8'));
const h = hipHeights(p.frames);
const n = h.length, ok = h.filter(x => x !== null).length;
const low = { 23: 0, 24: 0, 27: 0, 28: 0 };
for (const f of p.frames) if (f.raw) for (const j of [23, 24, 27, 28]) if (!(f.raw[j].visibility >= 0.65)) low[j]++;
const sorted = h.filter(x => x !== null).sort((a, b) => a - b), h0 = sorted[Math.floor(sorted.length * 0.95)];
// 每 1 秒取最低的 q（看蹲下去的形狀）
const per = [];
for (let i = 0; i < n; i += 30) { const w = h.slice(i, i + 30).filter(x => x !== null); per.push(w.length ? (Math.min(...w) / h0).toFixed(2) : ' -- '); }
console.log(file.split('/').pop(), 'frames', n, 'ok', ok, 'low-vis', JSON.stringify(low));
console.log('  每秒最低 q:', per.join(' '));
