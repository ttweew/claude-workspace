// 運動中：次數和角度的字各多大、設了目標時次數怎麼寫（手機、筆電；只量，不改）
import { pathToFileURL } from 'node:url';
const h = await import(pathToFileURL('/home/user/claude-workspace/tests/browser/harness.mjs').href);
const S = h.script([{ id: 'squat', depth: 0, frames: 60 }, ...h.rep('squat', { hold: 20, rest: 30 }), { id: 'squat', depth: 0.6, frames: 60 }]);
const site = await h.serve(), browser = await h.launch();
await Promise.all([['phone', { width: 390, height: 844, mobile: true }], ['laptop', { width: 1366, height: 768 }]].map(async ([name, o]) => {
    const { context, page } = await h.open(browser, S, o);
    await page.goto(site.base); await page.evaluate(() => { const s = [...document.querySelectorAll('select')].find(x => /goal/i.test(x.id) && /squat/i.test(x.id)) || [...document.querySelectorAll('select')][0]; if (s) { s.value = [...s.options].map(x => x.value).find(v => v === '10') || s.options[2].value; s.dispatchEvent(new Event('change', { bubbles: true })); } });
    await h.workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent.startsWith('1'), { settle: 1800, beforeStop: async () => {
        const r = await page.evaluate(() => { const f = el => { const c = getComputedStyle(el), b = el.getBoundingClientRect(), p = el.parentElement.getBoundingClientRect(); return { text: el.textContent, font: c.fontSize, card: Math.round(p.width) + 'x' + Math.round(p.height), w: Math.round(b.width) }; }; return { reps: f(document.getElementById('hudReps')), angles: [...document.querySelectorAll('[id^=hud]')].filter(e => /°/.test(e.textContent) && !e.children.length).slice(0, 2).map(e => ({ id: e.id, ...f(e) })) }; });
        console.log(name, JSON.stringify(r)); await page.screenshot({ path: process.argv[2] + '/goal_' + name + '.png' }); } });
    await context.close();
}));
await browser.close(); await site.close();
