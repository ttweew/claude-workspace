// 傳出去之後重新整理（手機把分頁收掉再打開）：下一個人看到什麼
const root = process.argv[2];
const { launch, open, serve } = await import(root + '/tests/browser/harness.mjs');
const { ASKS } = await import(root + '/js/data/survey.js');
const site = await serve(), browser = await launch();
const { context, page } = await open(browser, [], { width: 390, height: 844, mobile: true });
await context.addInitScript(() => { navigator.share = async () => {}; });
await page.goto(site.base + 'survey.html');
await page.evaluate(v => localStorage.setItem('surveyDraft', v), JSON.stringify({ code: 'K7Q2', since: 0, asks: Object.fromEntries(ASKS.map(a => [a.id, a.options[0]])), sus: Array(10).fill(3), note: '' }));
await page.reload();
await page.click('#sendBtn');
const look = async () => ({ code: await page.evaluate(() => JSON.parse(localStorage.getItem('surveyDraft')).code), answered: await page.$$eval('#form input:checked', l => l.length), nextShown: await page.isVisible('#nextBtn'), status: await page.$eval('#sendStatus', e => e.textContent) });
console.log('傳完', await look());
await page.reload();
console.log('重新整理', await look());
await browser.close(); await site.close();
