// 簡報頁本機截圖、看有沒有超出：node shot2.cjs <輸出資料夾（裡面有 project/slides）> <頁…>
const { chromium } = require('playwright'), fs = require('fs'), [, , DIR, ...ids] = process.argv;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 0.5 });
  for (const n of ids) {
    let html = fs.readFileSync(DIR + '/project/slides/' + n + '.html', 'utf8').replace('<aside>', '<aside style="display:none">').replace(/src="([^"]+)"/g, (m, u) => (fs.existsSync(u) ? 'src="data:image/png;base64,' + fs.readFileSync(u).toString('base64') + '"' : m));
    await p.setContent('<!doctype html><html><head><meta charset=utf-8><style>body{margin:0}section{position:relative;width:1920px;height:1080px;box-sizing:border-box;overflow:hidden}*{margin:0}</style></head><body>' + html + '</body></html>');
    const r = await p.evaluate(() => { const s = document.querySelector('section'), foot = s.querySelector('div[style*="bottom:64px"]'), kids = [...s.querySelectorAll('*')].filter(e => !foot.contains(e) && !e.closest('aside')); let max = 0, right = 0, who = ''; for (const e of kids) { const q = e.getBoundingClientRect(); if (q.height && q.bottom > max) { max = q.bottom; who = e.textContent.slice(0, 16); } if (q.width) right = Math.max(right, q.right); } return { 最下面: Math.round(max), 頁尾: Math.round(foot.getBoundingClientRect().top), 最右: Math.round(right), who }; });
    console.log(n, JSON.stringify(r)); await p.screenshot({ path: DIR + '/png/' + n + '.png' });
  }
  await b.close();
})();
