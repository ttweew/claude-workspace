// 對照圖：左「以前」、右「現在」
import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const D = process.argv[2], h = await import(pathToFileURL('/home/user/claude-workspace/tests/browser/harness.mjs').href), browser = await h.launch();
const img = f => 'data:image/png;base64,' + readFileSync(D + '/' + f).toString('base64');
const page = await (await browser.newContext({ viewport: { width: 940, height: 980 }, deviceScaleFactor: 2 })).newPage();
await page.setContent(`<body style="margin:0;background:#F4F3F0;color:#151618;font-family:system-ui,'Noto Sans TC',sans-serif"><div style="display:flex;justify-content:center;gap:56px;padding:36px 0">${[['以前：按「結束」後看到的', 'before.png'], ['現在：按「結束」後看到的', 'after.png']].map(([t, f]) => `<div><p style="margin:0 0 16px;font-size:22px;font-weight:700;text-align:center">${t}</p><img src="${img(f)}" style="display:block;width:390px;height:844px;border-radius:28px"></div>`).join('')}</div>`);
await page.waitForFunction(() => [...document.images].every(i => i.complete)); await page.screenshot({ path: D + '/成績單_以前和現在.png' }); await browser.close(); console.log('ok');
