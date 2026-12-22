// 把長截圖切小看細節（用瀏覽器切，這個環境沒有 Pillow）
import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const h = await import(pathToFileURL('/home/user/claude-workspace/tests/browser/harness.mjs').href);
const D = process.argv[2], browser = await h.launch(), page = await (await browser.newContext({ viewport: { width: 1300, height: 1500 } })).newPage();
for (const [src, name, x, y, w, ht] of JSON.parse(process.argv[3])) {
    await page.setContent(`<body style="margin:0"><div style="width:${w}px;height:${ht}px;overflow:hidden;position:relative"><img id="i" style="position:absolute;left:${-x}px;top:${-y}px" src="data:image/png;base64,${readFileSync(D + '/' + src).toString('base64')}"></div>`);
    await page.waitForFunction(() => document.getElementById('i').complete); await page.setViewportSize({ width: Math.max(320, w), height: ht });
    await page.screenshot({ path: D + '/' + name + '.png', clip: { x: 0, y: 0, width: w, height: ht } });
}
await browser.close(); console.log('cropped');
