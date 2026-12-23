// 比完那一刻各塊的位置有沒有疊在一起、超出畫面（不用跑比賽：直接把狀態改成 done，字放最長的）。node foot.mjs <專案> [輸出圖前面]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const [, , W, OUT] = process.argv; process.chdir(W);
const H = await import(pathToFileURL(join(W, 'tests/browser/harness.mjs')).href), site = await H.serve(), b = await H.launch();
for (const [w, h] of [[390, 844], [320, 568], [844, 390], [568, 320], [667, 375], [768, 1024], [1440, 900]]) {
    const page = await b.newPage({ viewport: { width: w, height: h } });
    await page.goto(site.base + 'battle.html');
    const out = await page.evaluate(() => {
        const $ = id => document.getElementById(id), a = $('arena'); a.hidden = false; a.dataset.state = 'done';
        $('arenaStatus').textContent = '右邊贏！20 下用了 115.8 秒；左邊做了 13 下';
        for (const id of ['againBtn', 'againHint', 'arenaTop', 'winsLeft', 'winsRight']) $(id).hidden = false;
        $('winsLeft').textContent = '贏 1 場'; $('winsRight').textContent = '贏 2 場'; $('countLeft').textContent = '13'; $('countRight').textContent = '20';
        $('arenaClock').textContent = '115.8 秒'; $('arenaGoal').textContent = '先到 20 下'; $('sideRight').classList.add('winner'); $('sideLeft').classList.add('loser');
        const list = [];
        const box = s => { const x = document.querySelector(s).getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom].map(Math.round); };
        for (const [text, cls] of [['右邊贏！', 'win right'], ['再舉 1.2 秒', 'win']]) {
            const n = $('arenaBanner'); n.textContent = text; n.className = 'arena-banner ' + cls; n.hidden = false;
            const all = { left: box('#sideLeft'), right: box('#sideRight'), top: box('#arenaTop'), banner: box('#arenaBanner'), foot: box('.arena-foot') };
            const hit = (p, q) => Math.min(p[2], q[2]) > Math.max(p[0], q[0]) && Math.min(p[3], q[3]) > Math.max(p[1], q[1]);
            const keys = Object.keys(all), bad = [];
            for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) if (hit(all[keys[i]], all[keys[j]])) bad.push(keys[i] + '×' + keys[j]);
            for (const k of keys) if (all[k][0] < 0 || all[k][1] < 0 || all[k][2] > innerWidth || all[k][3] > innerHeight) bad.push(k + ' 超出');
            list.push(text.slice(0, 4) + ' ' + (bad.join('、') || '都沒疊') + ' ' + JSON.stringify(all));
        }
        return list.join('\n  ');
    });
    console.log(w + '×' + h + '\n  ' + out);
    if (OUT) await page.screenshot({ path: OUT + w + 'x' + h + '.png' });
    await page.close();
}
await b.close(); await site.close();
