import { readFile } from 'node:fs/promises'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [W, FILE, a, b] = process.argv.slice(2), at = f => import(pathToFileURL(join(W, f)).href);
const { parseRecording } = await at('js/data/replay-core.js'); const p = parseRecording(await readFile(FILE, 'utf8')), asp = p.meta.videoWidth / p.meta.videoHeight;
const d = (x, y) => Math.hypot((x.x - y.x) * asp, x.y - y.y), mid = (x, y) => ({ x: (x.x + y.x) / 2, y: (x.y + y.y) / 2 }); const out = [];
for (const f of p.frames) { const t = f.t / 1000; if (t < a || t > b) continue; if (!f.raw) { out.push('—'); continue; } const l = f.raw; out.push((d(mid(l[11], l[12]), mid(l[23], l[24])) + d(l[11], l[12]) + d(l[23], l[24])).toFixed(2)); }
console.log(FILE.split('/').at(-1), `${a}~${b}s 每格原始大小：`, out.join(' '));
