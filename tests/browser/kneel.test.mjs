// 跪姿伏地挺身（12/14）：膝蓋著地做 3 下（瀏覽器端到端，假的 AI，合成的火柴人）
//   以前身體的直線看肩到腳踝，跪姿每一下都被說「塌腰」（MM-Fit 的跪姿 27 下全部）；現在看肩、髖、膝
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, workout } from './harness.mjs';
import { P } from '../../js/skeleton/landmarks.js';
import { FORM_RULES } from '../../js/analysis/form.js';

// 膝蓋著地、小腿翹起來：腳踝、腳跟、腳尖移到膝蓋正上方（和 tests/form.test.mjs 的 kneel 一樣）
const kneel = lm => {
    let out = lm;
    for (const s of ['LEFT', 'RIGHT']) {
        const knee = lm[P[s + '_KNEE']];
        for (const [name, up] of [['ANKLE', 0.15], ['HEEL', 0.16], ['FOOT_INDEX', 0.17]]) {
            const i = P[s + '_' + name];
            out = out.map((p, k) => (k === i ? { ...p, x: knee.x, y: knee.y - up } : p));
        }
    }
    return out;
};
const top = frames => ({ id: 'pushup', depth: 0, frames, edit: kneel });
const KNEELING = script([top(60), ...[1, 2, 3].flatMap(() => rep('pushup', { edit: kneel })), top(60)]);

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

test('跪姿伏地挺身 3 下：都數到，提示寫「（跪姿）」，不說塌腰（紅字、語音、紀錄都沒有）', async () => {
    const { context, page } = await open(browser, KNEELING);
    // 畫面上方出現過的紅字
    await context.addInitScript(() => {
        const seen = window.__formErrors = new Set();
        document.addEventListener('DOMContentLoaded', () => {
            const el = document.getElementById('formTipText');
            if (el) new MutationObserver(() => seen.add(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
        });
    });
    await workout(page, site.base, 'pushup', () => document.getElementById('hudReps').textContent === '3');
    assert.deepEqual(page.errors, []);
    const texts = (await page.evaluate(() => window.__toasts)).map(t => t.text);
    assert.equal(texts.length, 3, texts.join('｜'));
    // 「第 1 下 · 手肘 91° 到位（跪姿） · 相似 95%」：有錯誤的話會多寫錯誤的名字（例如「 · 塌腰」），這裡不能有
    texts.forEach((t, i) => assert.match(t, new RegExp('^第 ' + (i + 1) + ' 下 · 手肘 \\d+° \\S+（跪姿） · 相似 \\d+%$'), t));
    const sag = FORM_RULES.pushup.find(r => r.id === 'sag');
    const said = await page.evaluate(() => window.__said);
    assert.ok(!said.some(s => s.includes(sag.speech)), said.join('｜'));
    const shown = await page.evaluate(() => [...window.__formErrors].join('｜'));
    assert.ok(!shown.includes(sag.text), shown);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('workoutHistory') || '[]').slice(-1)[0] || null);
    assert.deepEqual([saved.workout, saved.count, saved.clean, saved.errors], ['pushup', 3, 3, {}]);
    await context.close();
});
