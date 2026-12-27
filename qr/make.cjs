const qr = require('qrcode-generator'), jsQR = require('jsqr');
const make = text => { const q = qr(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (!q.isDark(y, x)) continue; let w = 1; while (x + w < n && q.isDark(y, x + w)) w++; d += `M${x} ${y}h${w}v1h-${w}z`; x += w - 1; } 
  // 解回來對一次
  const k = 8, m = 4, W = (n + 2 * m) * k, a = new Uint8ClampedArray(W * W * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const o = (((y + m) * k + i) * W + (x + m) * k + j) * 4; a[o] = a[o + 1] = a[o + 2] = 0; }
  const back = jsQR(a, W, W); return { n, d, back: back && back.data }; };
for (const t of process.argv.slice(2)) { const r = make(t); console.log(t, r.n, r.back === t ? '讀得回來' : '讀不回來：' + r.back); require('fs').writeFileSync(t.includes('github.io') ? 'site.txt' : 'repo.txt', r.d); }
