import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'), S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad';
const { serve } = await import(pathToFileURL(S + '/wt_review/tests/browser/harness.mjs').href), site = await serve(), b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', env: { ...process.env, LANG: 'C.UTF-8' } });
for (const [n, w] of [['phone', 375], ['desk', 1100]]) { const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1.3 }); await p.goto(site.base + 'results.html'); await p.waitForTimeout(600);
  console.log(n, await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth])); await (await p.$('#angle')).screenshot({ path: S + '/angle_exp/out/page_' + n + '.png' }); await p.close(); }
await b.close(); await site.close();
