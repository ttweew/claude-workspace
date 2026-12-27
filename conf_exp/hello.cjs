const { chromium } = require('playwright');
(async () => { const t = Date.now(), b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const p = await b.newPage(); await p.setContent('<h1>hi</h1>'); console.log(await p.textContent('h1'), Date.now() - t, 'ms'); await b.close(); })();
