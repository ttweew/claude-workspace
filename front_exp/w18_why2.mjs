// w18：MediaPipe 量不到的格子，是不是剛好蹲到最低的時候（用 YOLO 同一格的 q 當「現在蹲多低」）
const [root, fa, fb] = process.argv.slice(2);
const { readFile } = await import('node:fs/promises');
const { parseRecording } = await import(root + '/js/data/replay-core.js');
const { hipHeights } = await import(root + '/tools/hip-count.mjs');
const ha = hipHeights(parseRecording(await readFile(fa, 'utf8')).frames), hb = hipHeights(parseRecording(await readFile(fb, 'utf8')).frames);
const sorted = hb.filter(x => x !== null).sort((a, b) => a - b), h0 = sorted[Math.floor(sorted.length * 0.95)];
const n = Math.min(ha.length, hb.length); const bins = { deep: [0, 0], mid: [0, 0], up: [0, 0] };
for (let i = 0; i < n; i++) { if (hb[i] === null) continue; const q = hb[i] / h0; const k = q < 0.7 ? 'deep' : q < 0.9 ? 'mid' : 'up'; bins[k][0]++; if (ha[i] === null) bins[k][1]++; }
console.log(fa.split('/').pop(), Object.entries(bins).map(([k, [t, miss]]) => k + '（YOLO 的 q ' + (k === 'deep' ? '<0.7' : k === 'mid' ? '0.7～0.9' : '≥0.9') + '）: MediaPipe 量不到 ' + miss + '／' + t).join('；'));
