// MediaPipe 的骨架有幾秒不在 YOLO 那個人身上（屁股差超過 0.6 個身長）：重新找人開、關各一次。node offsec.mjs <Mendeley 骨架> <清單> <資料夾…>
import { readFileSync, existsSync } from 'node:fs'; import { join, basename } from 'node:path';
const [M, LIST, ...DIRS] = process.argv.slice(2), names = readFileSync(LIST, 'utf8').trim().split('\n').map(s => s.trim()), tot = DIRS.map(() => ({ off: 0, none: 0, sec: 0, long: 0, clips: 0 })); let base = [];
const mid = (l, w, h, a, b) => [(l[a][0] + l[b][0]) / 2 * w, (l[a][1] + l[b][1]) / 2 * h];
for (const n of names) { const b = JSON.parse(readFileSync(join(M, n + '_B.json'), 'utf8')), row = []; if (!DIRS.every(d => existsSync(join(d, n + '_A.json')))) continue;
  DIRS.forEach((d, k) => { const a = JSON.parse(readFileSync(join(d, n + '_A.json'), 'utf8')), w = b.meta.videoWidth, h = b.meta.videoHeight; let off = 0, none = 0, run = 0, best = 0, seen = 0; const N = Math.min(a.frames.length, b.frames.length), dt = 1 / a.meta.sampleRate;
    for (let i = 0; i < N; i++) { const p = a.frames[i].landmarks, q = b.frames[i].landmarks; if (!q) continue; const m2 = mid(q, w, h, 23, 24), s2 = mid(q, w, h, 11, 12), size = Math.hypot(m2[0] - s2[0], m2[1] - s2[1]) * 3.4; if (!(size > 20)) continue; seen++; if (!p) { none++; run = 0; continue; } const m1 = mid(p, w, h, 23, 24); if (Math.hypot(m1[0] - m2[0], m1[1] - m2[1]) > 0.6 * size) { off++; run++; best = Math.max(best, run); } else run = 0; }
    row.push(`${basename(d)} ${(off * dt).toFixed(1)} 秒（最久 ${(best * dt).toFixed(1)}）${a.again?.length ? ' 重找 ' + a.again.join('、') : ''}`); const t = tot[k]; t.off += off * dt; t.none += none * dt; t.sec += seen * dt; t.long += best * dt >= 1; t.clips++; });
  console.log(n.replace('subject_', 's').padEnd(28), row.join('｜')); }
DIRS.forEach((d, k) => { const t = tot[k]; console.log(basename(d).padEnd(12), t.clips, '段，不在人身上', t.off.toFixed(0), '秒（', (100 * t.off / t.sec).toFixed(1) + '%），沒有骨架', t.none.toFixed(0), '秒，連續 1 秒以上的', t.long, '段，共', t.sec.toFixed(0), '秒'); });
