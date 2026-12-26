// 手機放地上，從近的地方走到定位：腳在畫面上剛好幾乎沒動、會被當成蹲著停住的機會有多少（亂數模擬）
let seed = 5; const u = () => ((seed = seed * 48271 % 2147483647) / 2147483647), n = (m, s) => m + s * Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), r = (a, b) => a + (b - a) * u();
const N = 200000; for (const [name, hs] of [['地上', [0.1, 0.25]], ['椅子上', [0.4, 0.6]], ['桌上', [0.75, 1.05]]]) for (const lim of [0.06, 0.08, 0.1, 0.15, 0.2]) { let all = 0, near = 0, both = 0;
  for (let i = 0; i < N; i++) { const h = r(...hs), d0 = r(0.9, 1.6), d1 = r(2, 3), w0 = r(0.12, 0.35), w1 = r(0.2, 0.5), x0 = n(0, 0.1), x1 = n(0, 0.12), leg0 = 0.84 / d0, leg1 = 0.84 / d1, s = leg1 / leg0;
    const A = [[(x0 - w0 / 2) / d0, (h - 0.08) / d0], [(x0 + w0 / 2) / d0, (h - 0.08) / d0]], B = [[(x1 - w1 / 2) / d1, (h - 0.08) / d1], [(x1 + w1 / 2) / d1, (h - 0.08) / d1]];
    const move = Math.max(...[0, 1].map(k => Math.hypot(A[k][0] - B[k][0], A[k][1] - B[k][1]))) / leg0, st0 = Math.abs(A[1][0] - A[0][0]), st1 = Math.abs(B[1][0] - B[0][0]); all++;
    if (move <= lim) { near++; if (Math.abs(st1 - st0) < Math.abs(st1 - s * st0)) both++; } }
  console.log(name, '腳動不到', lim, (near / all * 100).toFixed(1) + '%', '間距也像沒動', (both / all * 100).toFixed(1) + '%'); }
