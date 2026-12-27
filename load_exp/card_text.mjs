const [root] = process.argv.slice(2);
const H = await import(root + '/tests/browser/harness.mjs');
const site = await H.serve(), browser = await H.launch(), { page } = await H.open(browser, [], { width: 390, height: 844, mobile: true });
await page.goto(site.base + 'help.html');
console.log(await page.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); return ['dayCard', 'trialTasksCard', 'taskCard', 'subjectCard', 'tiredTasksCard', 'placeTasksCard'].map(id => '=== ' + id + '\n' + (document.getElementById(id)?.innerText || '沒有')).join('\n\n'); }));
await browser.close(); await site.close();
