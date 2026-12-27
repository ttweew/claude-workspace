const [root] = process.argv.slice(2);
const P = await import(root + '/tests/person.mjs');
const thigh = knee => { const b = P.squat({ knee }), h = b.LEFT_HIP, k = b.LEFT_KNEE; return Math.atan2(h[1] - k[1], Math.hypot(h[0] - k[0], h[2] - k[2])) * 180 / Math.PI; };
for (const k of [57, 58, 80, 138]) console.log('膝蓋', k, '° → 大腿比平行高', thigh(k).toFixed(1), '°');
const mean = (7 * Math.max(0, thigh(80)) + 3 * Math.max(0, thigh(138))) / 10;
console.log('第 1 組真的平均差', mean.toFixed(1), '°');
