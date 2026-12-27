import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const W = process.argv[2], K = +(process.argv[3] || 0.3), HZ = +(process.argv[4] || 30), imp = p => import(pathToFileURL(join(W, p)).href);
const { Battle } = await imp('js/analysis/battle.js'), { demoLandmarks } = await imp('tests/helpers.mjs');
const half = ox => p => ({ ...p, x: ox + (p.x - 0.1) * 0.6, y: 0.9 - (0.9 - p.y) * 0.6 });
const depths = []; const add = (n, f) => { for (let i = 0; i < n; i++) depths.push(f(i)); };
add(200, () => 0); if (K) { add(26, i => i / 25 * K); add(26, i => (1 - i / 25) * K); add(25, () => 0); } for (let r = 0; r < 3; r++) { add(26, i => i / 25); add(26, i => 1 - i / 25); add(25, () => 0); } add(100, () => 0);
const person = (d, ox) => { const lm = demoLandmarks('squat', d).map(half(ox)), xs = lm.map(p => p.x), ys = lm.map(p => p.y); return { landmarks: lm, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; };
const b = new Battle('squat', 5); let last = '';
for (let t = 0, i = 0; ; t += 1000 / HZ, i++) { const k = Math.floor(t * 30 / 1000); if (k >= depths.length) break; if (i === 60) b.start(t);
  const ev = b.update(t, [person(0, 0.02), person(depths[k], 0.52)], 640, 480), c = b.players.right.tracker.counter; const s = c.state + ' ' + (ev.map(e => e.type).join() || ''); if (s !== last) { console.log((t / 1000).toFixed(2), s, Math.round(b.players.right.processed?.angles.RIGHT_KNEE ?? -1), Math.round(b.players.right.processed?.angles.LEFT_KNEE ?? -1), c.config.up, c.config.down); last = s; } }
console.log('右邊', b.players.right.count);
