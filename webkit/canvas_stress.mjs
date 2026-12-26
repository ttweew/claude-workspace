// 一直畫、一直換大小、一直丟掉重開的畫布：看 Linux 版 WebKit 的網頁程式多久當掉一次
//   node canvas_stress.mjs <plain|wrf> <幾秒> [bitmap]；wrf：畫布用 willReadFrequently（不用顯示卡加速）
//   bitmap：和網站一樣，每一格把影片截成圖（createImageBitmap）交給背景執行緒畫到 OffscreenCanvas，再丟掉
import { createRequire } from 'node:module';
const { webkit } = createRequire('/opt/node_modules/')('playwright');
import { readFileSync } from 'node:fs';
const [mode, secs, how] = [process.argv[2], Number(process.argv[3] || 60), process.argv[4] || ''], video = readFileSync('/opt/camera.webm').toString('base64');
const b = await webkit.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } });
const until = Date.now() + secs * 1000; let crashes = 0, frames = 0, sent = 0;
while (Date.now() < until) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }), p = await ctx.newPage();
    let dead = null; const crashed = new Promise(r => p.on('crash', () => { dead = true; r(); }));
    await p.setContent('<style>canvas{display:inline-block}</style><div id=box></div><p id=t>0</p>').catch(() => {});
    await p.evaluate(([wrf, how, video]) => {
        // 12 張小畫布，每一格都重畫（每一張每一格都要交給合成畫面的執行緒一次）；三不五時換大小、換一張新的
        const box = document.getElementById('box'), t = document.getElementById('t'), opt = wrf ? { willReadFrequently: true } : undefined;
        const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; box.append(c); return { c, g: c.getContext('2d', opt) }; };
        const list = Array.from({ length: 12 }, (_, i) => make(60 + i * 9, 48 + i * 7)); let n = 0;
        const frame = () => {
            n++;
            list.forEach(({ c, g }, k) => {
                g.clearRect(0, 0, c.width, c.height); g.lineWidth = 2 + (n + k) % 5; g.strokeStyle = 'hsl(' + (n * 3 + k * 30) % 360 + ' 80% 50%)';
                for (let i = 0; i < 4; i++) { const x = (i * 37 + n * 3 + k) % c.width, y = (i * 53 + n * 5) % c.height; g.beginPath(); g.moveTo(x, y); g.lineTo(c.width - x, y / 2); g.stroke(); g.beginPath(); g.arc(x, y, 3 + (i + n) % 6, 0, 7); g.fill(); }
                if (k % 4 === 0) { g.font = (9 + n % 7) + 'px sans-serif'; g.fillText(n * 7919 % 997, 4, 14); }
            });
            if (n % 5 === 0) { const k = list[n / 5 % 12]; k.c.width = 50 + n * 31 % 120; k.c.height = 40 + n * 17 % 90; }
            if (n % 13 === 0) { const i = n / 13 % 12, old = list[i]; old.c.remove(); list[i] = make(50 + n * 13 % 120, 40 + n * 7 % 90); }
            t.textContent = n; requestAnimationFrame(frame);
        };
        frame();
        if (!how) return;
        const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.style.width = '200px'; box.prepend(v);
        v.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(video), c => c.charCodeAt(0))], { type: 'video/webm' })); v.play();
        const w = new Worker(URL.createObjectURL(new Blob([`const c = new OffscreenCanvas(320, 320), g = c.getContext('2d', { willReadFrequently: true });
            onmessage = e => { for (const b of e.data) { g.drawImage(b, 0, 0, b.width, b.height, 0, 40, 320, 240); b.close(); } g.getImageData(0, 0, 320, 320); postMessage(1); };`])));
        let free = true, sent = 0; w.onmessage = () => { free = true; };
        const send = async () => { if (free && v.readyState >= 2) { free = false; const list = await Promise.all([0, 1, 2, 3].map(() => createImageBitmap(v))); sent += list.length; window.__sent = sent; w.postMessage(list, list); } requestAnimationFrame(send); };
        send();
    }, [mode === 'wrf', how, video]).catch(() => {});
    await Promise.race([crashed, new Promise(r => setTimeout(r, Math.min(12000, Math.max(500, until - Date.now()))))]);
    if (dead) crashes++; else { frames += Number(await p.textContent('#t').catch(() => 0)); sent += Number(await p.evaluate(() => window.__sent || 0).catch(() => 0)); }
    await ctx.close().catch(() => {});
}
console.log(mode, secs + ' 秒', '當掉', crashes, '次，沒當掉的頁面共畫', frames, '格，交給背景', sent, '張'); await b.close().catch(() => {}); process.exit(0);
