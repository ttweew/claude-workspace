import { readFile } from 'node:fs/promises';
const repo = process.argv[2];
const { parseRecording } = await import(repo + '/js/data/replay-core.js');
const { P, isVisible } = await import(repo + '/js/skeleton/landmarks.js');
for (const f of process.argv.slice(3)) {
  const parsed = parseRecording(await readFile(f, 'utf8'));
  const cnt = {};
  let blocked = 0;
  for (const fr of parsed.frames) {
    if (!fr.raw) continue;
    const bad = s => ['SHOULDER', 'ELBOW', 'WRIST'].filter(k => !isVisible(fr.raw[P[s + '_' + k]]));
    const L = bad('LEFT'), R = bad('RIGHT');
    if (!L.length || !R.length) continue;
    blocked++;
    const key = 'L:' + L.join('+') + ' R:' + R.join('+');
    cnt[key] = (cnt[key] || 0) + 1;
  }
  console.log(f.split('/').pop(), 'blocked', blocked, Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + '=' + v).join('  '));
}
