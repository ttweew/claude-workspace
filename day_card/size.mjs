// 錄影那天的量：一個檔多大、幾個檔、加起來多大
const { examSet } = await import(process.argv[2] + '/tests/exam-sets.mjs');
const { syntheticSet } = await import(process.argv[2] + '/tests/synthetic-sets.mjs');
const { gzipSync } = await import('node:zlib');
const f = examSet('A', 'try1'), g = syntheticSet('A', 'squat', 'good');
for (const x of [f, g]) { const r = JSON.parse(x.text), n = r.frames.length; console.log(x.name, '格', n, 'MB', (x.text.length / 1e6).toFixed(2), '每格 KB', (x.text.length / n / 1e3).toFixed(2), '壓縮後 MB', (gzipSync(x.text).length / 1e6).toFixed(2), Object.keys(r.frames[0]).join()); }
