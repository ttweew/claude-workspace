// 每個瀏覽器測試檔案花多久：從本機的測試輸出（TAP）裡的名字對回檔案，再算分三組會多不平均
import { readFileSync, readdirSync } from 'node:fs';
const [,, ...outs] = process.argv;
const files = readdirSync('tests/browser').filter((f) => f.endsWith('.test.mjs')).sort();
const src = Object.fromEntries(files.map((f) => [f, readFileSync(`tests/browser/${f}`, 'utf8')]));
const dur = {}; let missed = 0;
for (const o of outs) {
  const lines = readFileSync(o, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(?:not )?ok \d+ - (.*)$/); if (!m) continue;
    const name = m[1].replace(/\\#/g, '#').replace(/\\\\/g, '\\');
    const d = lines.slice(i, i + 8).join('\n').match(/duration_ms: ([\d.]+)/); if (!d) continue;
    const f = files.find((x) => src[x].includes(name.slice(0, 24)));
    if (!f) { missed++; continue; }
    dur[f] = (dur[f] ?? 0) + Number(d[1]) / 1000;
  }
}
for (const n of [3, 4]) {
  const s = Array(n).fill(0); files.forEach((f, i) => { s[i % n] += dur[f] ?? 0; });
  console.log(n, '組（照檔名輪流）', s.map((x) => Math.round(x)).join(' / '), '秒');
}
console.log('對不到', missed); console.log(Object.entries(dur).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([f, d]) => `${f} ${Math.round(d)}`).join('\n'));
