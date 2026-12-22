// 前後並排（左：改之前，右：改之後）
import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const h = await import(pathToFileURL('/home/user/claude-workspace/tests/browser/harness.mjs').href), browser = await h.launch(), D = process.argv[2];
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
for (const [a, b, out, w, ht, y] of JSON.parse(process.argv[3])) {
    const img = f => 'data:image/png;base64,' + readFileSync(D + '/' + f).toString('base64');
    await page.setViewportSize({ width: w * 2 + 20, height: ht });
    await page.setContent(`<body style="margin:0;background:#fff;display:flex;gap:20px">${[a, b].map(f => `<div style="width:${w}px;height:${ht}px;overflow:hidden;position:relative"><img style="position:absolute;top:${-y}px;width:${w}px" src="${img(f)}"></div>`).join('')}`);
    await page.waitForFunction(() => [...document.images].every(i => i.complete)); await page.screenshot({ path: D + '/' + out + '.png' });
}
await browser.close(); console.log('ok');
