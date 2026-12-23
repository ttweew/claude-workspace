// ALEX-GYM-1：每一下 16 格的骨架（網站自己重算的），有沒有兩下一模一樣。node dup_alex.mjs <own_pose.json> <labels.json>
import { readFileSync } from 'node:fs'; const [, , F, L] = process.argv, D = JSON.parse(readFileSync(F, 'utf8')), T = JSON.parse(readFileSync(L, 'utf8')).slice(1), A = Array.isArray(D) ? D : D.samples || Object.values(D);
const IDS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], P = [];
for (let a = 0; a < A.length; a++) for (let b = a + 1; b < A.length; b++) { let s = 0, n = 0; const x = A[a], y = A[b]; if (!x || !y) continue; for (let i = 0; i < 16; i++) if (x[i] && y[i]) for (const k of IDS) { s += Math.hypot(x[i][k][0] - y[i][k][0], x[i][k][1] - y[i][k][1]); n++; } if (n >= 100) P.push([s / n, a, b]); }
P.sort((p, q) => p[0] - q[0]); console.log(F.split('/').pop(), A.length, T.length); for (const [d, a, b] of P.slice(0, 8)) console.log(d.toFixed(4), '影片', T[a][1], '第', T[a][2], '｜影片', T[b][1], '第', T[b][2]);
