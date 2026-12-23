// 照真的用法在真的網頁走一遍（12/23，docs/phone-placement.md「當下的提示」）：模擬的人（tests/person.mjs）在手機旁邊按「開始」→ 走到定位 → 做 → 走回來按「結束」
//   手機直拿（鏡頭 480×640）。記下整個過程唸了哪幾句、亮過哪些橘色大字、跳過哪些紅字
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, workout, summary } from './harness.mjs';
import { film, PHONES, session } from '../person.mjs';
import { LANDMARKS } from '../../js/skeleton/landmarks.js';

const LEGS = LANDMARKS.map(([key], i) => (/KNEE|ANKLE|HEEL|FOOT/.test(key) ? i : -1)).filter(i => i >= 0);
const frames = (id, options, phone) => film(session(id, options), PHONES[phone], { workout: id, fps: 30 }).frames.map(f => f.landmarks);

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 直拿的假鏡頭；記下畫面上出現過的字
async function phone(list) {
    const { context, page } = await open(browser, list, { width: 390, height: 844, mobile: true });
    await context.addInitScript(() => {
        navigator.mediaDevices.getUserMedia = async () => {
            const c = document.createElement('canvas');
            [c.width, c.height] = [480, 640];
            const g = c.getContext('2d');
            let n = 0;
            const draw = () => { g.fillStyle = '#5a88b8'; g.fillRect(0, 0, 480, 640); g.fillStyle = '#e8eef5'; g.fillRect(150 + (n++ % 20), 90, 160, 460); };
            draw();
            setInterval(draw, 33);
            return c.captureStream(30);
        };
        const seen = window.__seen = { banner: [], red: [], gone: 0 };
        document.addEventListener('DOMContentLoaded', () => {
            const watch = (box, text, list) => {
                const el = document.getElementById(box), words = document.getElementById(text);
                if (!el || !words) return;
                new MutationObserver(() => { if (!el.hidden && words.textContent && list.at(-1) !== words.textContent) list.push(words.textContent); }).observe(el, { attributes: true, childList: true, characterData: true, subtree: true });
            };
            watch('banner', 'banner', seen.banner);
            watch('formTip', 'formTipText', seen.red);
            // 數到之後，次數有沒有不見過（走回手機旁邊時角度都量不到，以前下面整塊收起來，12/23）
            const hud = document.getElementById('hud'), reps = document.getElementById('hudReps');
            new MutationObserver(() => { if (!document.getElementById('stage').hidden && !hud.hidden && reps.textContent !== '0' && !reps.checkVisibility({ visibilityProperty: true })) seen.gone++; })
                .observe(hud, { attributes: true });
        });
    });
    return { context, page };
}
// 站位的話：不算次數、做完的教練建議；按「開始」時先講的一個空白是讓 iPhone 肯出聲（js/ui/sound.js），聽不到
const setup = said => said.filter(s => s.trim() && !/^\d+ 下/.test(s) && !s.startsWith('教練建議'));

test('深蹲（手機在桌上、側身 3 公尺）：只聽到「請往後退」「站好了」和次數；走回手機按結束不再唸，沒有紅字', async () => {
    const { context, page } = await phone(frames('squat', { d: 3, n: 3 }, '桌上'));
    await workout(page, site.base, 'squat', () => document.getElementById('hudReps').textContent === '3', { settle: 4500 });
    assert.deepEqual(page.errors, []);
    const { said, seen } = await page.evaluate(() => ({ said: window.__said, seen: window.__seen }));
    assert.deepEqual(setup(said), ['看不到腳，請往後退', '站好了'], said.join('｜'));
    assert.deepEqual(seen.red, []);
    assert.equal(seen.gone, 0, '走回手機旁邊時次數還在');
    assert.match((await summary(page)).lines[0], /^深蹲 3 下/);
    await context.close();
});

test('伏地挺身（面對手機，腳被身體擋住）：先說「側面趴下」、趴好說「趴好了」；做的時候沒有橘色大字、沒有紅字，次數對', async () => {
    const list = frames('pushup', { yaw: 90, n: 3, bent: 1.2 }, '桌上');
    // 真人面對手機趴著時，腳在身體後面：可信度很低（合成的人不會自己擋住）。肩膀低於畫面一半的格子就是趴著
    for (const f of list) if (f[11][1] > 0.62) for (const i of LEGS) f[i] = [f[i][0], f[i][1], f[i][2], 0.3];
    const { context, page } = await phone(list);
    await workout(page, site.base, 'pushup', () => document.getElementById('hudReps').textContent === '3', { settle: 600 });
    assert.deepEqual(page.errors, []);
    const { said, seen } = await page.evaluate(() => ({ said: window.__said, seen: window.__seen }));
    assert.deepEqual(setup(said), ['看不到腳，請往後退', '側面趴下，手撐好', '趴好了'], said.join('｜'));
    assert.deepEqual(seen.red, []);
    const near = seen.banner.lastIndexOf('看不到腳，請再往後退一點');
    assert.deepEqual(seen.banner.slice(near + 1).filter(t => !t.startsWith('未偵測到人體')), [], seen.banner.join('｜'));
    assert.match((await summary(page)).lines[0], /^伏地挺身 3 下/);
    await context.close();
});
