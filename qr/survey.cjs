// 問卷頁的 QR code：一條路徑（每一列連續的黑格合成一段），M 級糾錯；再用 jsqr 讀回來確認
const qr = require('qrcode-generator'); const URL_ = 'https://ttweew.github.io/claude-workspace/survey.html';
const q = qr(0, 'M'); q.addData(URL_); q.make(); const n = q.getModuleCount(); let d = '';
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) { let w = 1; while (x + w < n && q.isDark(y, x + w)) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; }
console.log(n, d.length); require('fs').writeFileSync('survey.txt', JSON.stringify({ n, d }));
try { const jsqr = require('jsqr'), s = 6, size = (n + 8) * s, a = new Uint8ClampedArray(size * size * 4).fill(255);
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) { const p = (((y + 4) * s + i) * size + (x + 4) * s + j) * 4; a[p] = a[p + 1] = a[p + 2] = 0; }
console.log('讀回來：', (jsqr(a, size, size) || {}).data); } catch (e) { console.log('沒有 jsqr', e.message); }
