// 前後對照圖：node compose.mjs <截圖資料夾> <輸出資料夾>
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const { chromium } = createRequire('/home/user/claude-workspace/package.json')('playwright');
const [src, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const img = n => 'data:image/png;base64,' + fs.readFileSync(path.join(src, n + '.png')).toString('base64');
const SHEETS = [
    ['1_成績單', '做完按「結束」', [['改之前', 'old_done', '回到首頁最上面，成績要自己往下找'], ['改之後', 'new_done', '直接看到：幾下、幾分、下次先改什麼']]],
    ['2_運動中', '正在蹲', [['改之前', 'old_live', '次數是最小的一格，關節一直是紅的'], ['改之後', 'new_live', '圈跟著往下蹲填滿，寫還差幾度，到位變綠']]],
    ['3_首頁', '打開首頁', [['改之前', 'old_home', '很長，中間夾著八張設定卡'], ['改之後', 'new_home', '上次的成績放最上面；設定收進右下角「設定」']]],
    ['4_新加的', '新加的三個', [['教你站好', 'new_place', '一次只說一件事，站好就變綠、收起來'], ['分享成一張圖', 'new_share', '傳到 LINE、IG；只有數字和骨架線條'], ['出狀況時', 'new_refused', '說清楚為什麼，還有一步一步怎麼辦']]]
];
const b = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8' } });
for (const [name, title, cols] of SHEETS) {
    const p = await b.newPage({ viewport: { width: 60 + cols.length * 430, height: 1060 }, deviceScaleFactor: 1.5 });
    await p.setContent(`<style>body{margin:0;padding:34px 30px;background:#EDEBE6;color:#151618;font-family:system-ui,"Noto Sans TC",sans-serif}h1{margin:0 0 20px 10px;font-size:34px}.r{display:flex}.c{width:390px;padding:0 20px 0 10px;box-sizing:content-box}
    h2{margin:0 0 4px;font-size:24px}p{margin:0 0 14px;min-height:27px;font-size:18px;color:#55585E}img{display:block;width:390px;border-radius:28px;box-shadow:0 8px 30px rgba(0,0,0,.28)}.new h2{color:#1F8A5B}</style>
    <h1>${title}</h1><div class="r">${cols.map(([h, f, t], i) => `<div class="c ${h === '改之前' ? '' : 'new'}"><h2>${h}</h2><p>${t || '&nbsp;'}</p><img src="${img(f)}"></div>`).join('')}</div>`);
    await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
}
await b.close();
