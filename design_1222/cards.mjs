// 成績圖卡：各種情況畫出來看。node cards.mjs <網站資料夾> <輸出資料夾>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const [root, out] = process.argv.slice(2);
const h = await import(pathToFileURL(path.join(root, 'tests/browser/harness.mjs')).href);
const { demoLandmarks } = await import(pathToFileURL(path.join(root, 'tests/helpers.mjs')).href);
fs.mkdirSync(out, { recursive: true });
const site = await h.serve(), browser = await h.launch();
const { context, page } = await h.open(browser, []);
await page.goto(site.base + 'index.html');
const day = new Date(2026, 11, 22, 18, 30).getTime();
const rep = (id, min, depth, extra = {}) => ({ min, depth, errors: [], pose: { landmarks: demoLandmarks(id, Math.min(1, (168 - min) / 83)), facing: 1, width: 640, height: 480 }, ...extra });
const mins = [84, 88, 92, 86, 97, 104, 95, 89, 87, 100];
const squat = { s: { workout: 'squat', date: day, count: 10, good: 7, close: 2, shallow: 1, tempo: 2.3, minutes: 0.9 }, marks: 'ggcgccsggc'.slice(0, 10), score: 85, items: mins.map(m => rep('squat', m, m <= 90 ? 'good' : 'close')), scores: mins.map(m => 180 - m), earlier: [{ workout: 'squat', date: day - 9e7, count: 8, good: 5, close: 2, shallow: 1, tempo: 2.4 }] };
const many = Array.from({ length: 128 }, (_, i) => 80 + (i * 37) % 45);
const CASES = {
    squat,
    first: { ...squat, earlier: [], s: { ...squat.s, count: 3, good: 3 }, marks: 'ggg', items: squat.items.slice(0, 3), scores: [90, 88, 92] },
    many: { s: { ...squat.s, count: 128, good: 100 }, marks: many.map(m => (m <= 95 ? 'g' : m < 110 ? 'c' : 's')).join(''), score: 71, items: many.map(m => rep('squat', m, 'good')), scores: [], earlier: squat.earlier },
    pushup: { s: { workout: 'pushup', date: day, count: 12, good: 11, close: 1, shallow: 0, tempo: 1.8, minutes: 0.5 }, marks: 'g'.repeat(11) + 'c', score: 92, items: Array.from({ length: 12 }, (_, i) => rep('pushup', 88 + i, 'good')), scores: [], earlier: [] },
    lunge: { s: { workout: 'lunge', date: day, count: 8, good: 8, close: 0, shallow: 0, tempo: 2.9, minutes: 0.6 }, marks: 'gggggggg', score: 88, items: Array.from({ length: 8 }, (_, i) => rep('lunge', 92 - i, 'good')), scores: [], earlier: [] },
    plank: { s: { workout: 'plank', date: day, count: 1, best: 65.4, total: 65.4, minutes: 1.2, goal: 60 }, marks: 'g', score: 90, items: [], scores: [], sway: '±1.2°', earlier: [{ workout: 'plank', date: day - 9e7, count: 1, best: 40, total: 40 }] },
    front: { s: { workout: 'squat', date: day, count: 9, good: 0, close: 0, shallow: 0, front: 9, tempo: 2.1, minutes: 0.5 }, marks: 'fffffffff', score: null, items: Array.from({ length: 9 }, () => ({ front: true })), scores: [], earlier: [] },
    old: { ...squat, items: [], scores: [] }
};
for (const [name, c] of Object.entries(CASES)) {
    const url = await page.evaluate(async x => {
        const { cardPlan } = await import('/js/analysis/share-card.js'), { drawCard, cardFigure } = await import('/js/ui/share-card.js');
        const plan = cardPlan(x);
        return drawCard(document.createElement('canvas'), plan, cardFigure(plan, x.items), 'ttweew.github.io/claude-workspace').toDataURL('image/png');
    }, c);
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close(); await site.close();
