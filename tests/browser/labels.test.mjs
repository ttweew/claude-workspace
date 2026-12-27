// 關節編號（「顯示編號」、點關節看編號；瀏覽器端到端，假的 MediaPipe）：手機直拿、電腦、後鏡頭各考一次
//   打開：12 個主要關節、2 個中心點都有標籤，編號和名稱對，膝蓋、髖的角度接在後面，不互相蓋住、不超出畫面；關掉就收起來，重新整理以後記得
//   點一下關節：跳出來的是那一個關節（前鏡頭左右相反也要對），3 秒後收起來
// 12/28 加的：以前只有暫存區的舊測試在看，那裡的人在手機畫面上只佔兩成高，12/22 起網站會說「離太遠了」，測試等不到「已偵測到全身」，5 天沒有人發現
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, tool } from './harness.mjs';
import { demoLandmarks } from '../helpers.mjs';
import { LANDMARKS, P } from '../../js/skeleton/landmarks.js';

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

// 面對鏡頭、蹲一半不動：手往前伸，每個關節在畫面上都分得開
const POSE = { id: 'squat', depth: 0.6, yaw: 1 };
const body = demoLandmarks(POSE.id, POSE.depth, { yaw: POSE.yaw });
const mid = (a, b) => ({ x: (body[P[a]].x + body[P[b]].x) / 2, y: (body[P[a]].y + body[P[b]].y) / 2 });
// 標籤上該寫的字、關節在鏡頭畫面上的位置（比例）
const JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].map(id => ({ text: id + LANDMARKS[id][1], at: body[id] }));
const SPOTS = [...JOINTS, { text: '肩膀中心', at: mid('LEFT_SHOULDER', 'RIGHT_SHOULDER') }, { text: '髖部中心', at: mid('LEFT_HIP', 'RIGHT_HIP') }];

const shown = page => page.evaluate(() => [...document.querySelectorAll('.joint-label')].filter(el => !el.hidden).map(el => {
    const r = el.getBoundingClientRect();
    return { text: el.textContent, picked: el.classList.contains('picked'), box: [r.left, r.top, r.right, r.bottom] };
}));
const count = (page, n) => page.waitForFunction(k => [...document.querySelectorAll('.joint-label')].filter(el => !el.hidden).length === k, n, { timeout: 15000 });
// 鏡頭畫面上的比例 → 螢幕上的位置（影像留黑邊照比例放進畫面；鏡像時左右相反）
const onScreen = (page, at) => page.evaluate(({ x, y }) => {
    const v = document.getElementById('video'), r = v.getBoundingClientRect(), k = Math.min(r.width / v.videoWidth, r.height / v.videoHeight);
    const w = v.videoWidth * k, h = v.videoHeight * k;
    return [r.left + (r.width - w) / 2 + (v.classList.contains('mirrored') ? 1 - x : x) * w, r.top + (r.height - h) / 2 + y * h];
}, { x: at.x, y: at.y });

async function start(page) {
    await page.goto(site.base + 'index.html');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    await page.click('#startBtn');
    await page.waitForFunction(() => document.getElementById('poseStatus').textContent === '已偵測到全身', null, { timeout: 20000 });
}

for (const [name, options, rear] of [
    ['手機直拿、前鏡頭', { width: 390, height: 844, mobile: true, tall: true }, false],
    ['電腦', { width: 1280, height: 720 }, false],
    ['手機直拿、後鏡頭', { width: 390, height: 844, mobile: true, tall: true }, true]
]) {
    test('關節編號（' + name + '）：14 個標籤都在、字對、不互相蓋住；點哪個關節就說是哪一個，3 秒後收起來；關掉、重新整理都記得', async () => {
        const { context, page } = await open(browser, script([{ ...POSE, frames: 1800 }]), options);
        if (rear) await context.addInitScript(() => {
            const get = MediaDevices.prototype.getUserMedia;
            MediaDevices.prototype.getUserMedia = async function (...args) {
                const stream = await get.apply(this, args), track = stream.getVideoTracks()[0], settings = track.getSettings.bind(track);
                track.getSettings = () => ({ ...settings(), facingMode: 'environment' });
                return stream;
            };
        });
        await start(page);
        assert.equal(await page.evaluate(() => document.getElementById('video').classList.contains('mirrored')), !rear, '前鏡頭才左右相反');
        // 平常只有膝蓋、髖的四個角度
        await count(page, 4);
        assert.ok((await shown(page)).every(l => /^\d+°$/.test(l.text)));

        await tool(page, '#labelBtn');
        await count(page, 14);
        const labels = await shown(page);
        for (const { text } of SPOTS) {
            const mine = labels.filter(l => l.text.startsWith(text));
            assert.equal(mine.length, 1, text + '：' + labels.map(l => l.text));
            assert.match(mine[0].text.slice(text.length), /膝|髖(?!部)/.test(text) ? /^\d+°$/ : /^$/, mine[0].text);
        }
        const view = page.viewportSize();
        for (let i = 0; i < labels.length; i++) {
            const a = labels[i].box;
            assert.ok(a[0] >= 0 && a[1] >= 0 && a[2] <= view.width && a[3] <= view.height, labels[i].text + ' 超出畫面 ' + a);
            for (let j = i + 1; j < labels.length; j++) {
                const b = labels[j].box;
                assert.ok(!(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]), labels[i].text + ' 蓋到 ' + labels[j].text);
            }
        }

        // 關掉編號，一個一個點
        await tool(page, '#labelBtn');
        await count(page, 4);
        for (const { text, at } of SPOTS) {
            await page.mouse.click(...await onScreen(page, at));
            await page.waitForFunction(t => { const el = document.querySelector('.joint-label.picked'); return el && !el.hidden && el.textContent === t; }, text, { timeout: 2000 })
                .catch(async () => assert.fail('點「' + text + '」，跳出來的是 ' + JSON.stringify((await shown(page)).map(l => l.text))));
        }
        await page.waitForTimeout(3300);
        assert.deepEqual((await shown(page)).filter(l => l.picked), [], '3 秒後收起來');
        assert.equal((await shown(page)).length, 4);

        // 打開以後重新整理：下次打開網站還是開著
        await tool(page, '#labelBtn');
        await count(page, 14);
        await start(page);
        await count(page, 14);
        assert.deepEqual(page.errors, []);
        await context.close();
    });
}
