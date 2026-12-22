// 語音對話教練（12/1，js/ui/voice-chat.js、js/analysis/voice-intent.js、voice-reply.js）：瀏覽器端到端，假的 MediaPipe、假的語音辨識
//   假的語音辨識：window.__hear('教練幾下了') 就像聽到這一句（最多 3 種猜法）；網站講的話記在 window.__said（harness.mjs 的假語音）
//   沒叫教練不理；幾下了（和儀表板一樣）、開始／停止錄影、換動作、打開影子、我做得怎樣、你會什麼、再說一次、結束
//   關著不聽；開鏡頭中途打開就開始聽；沒允許麥克風就停、寫出原因；瀏覽器不支援時開關不能勾；axe-core
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, open, script, rep, violations, settings } from './harness.mjs';
import { HELP_TEXT } from '../../js/analysis/voice-intent.js';

const SQUAT = script([{ id: 'squat', depth: 0, frames: 60 }, ...[1, 2, 3].flatMap(() => rep('squat', { rest: 30 })), { id: 'squat', depth: 0, frames: 2400 }]);

// 假的語音辨識：瀏覽器的 SpeechRecognition、webkitSpeechRecognition 換成這個；start 之後才聽得到
const FAKE_RECOGNITION = () => {
    const recs = window.__recs = [];
    window.__listening = 0;
    class FakeRecognition {
        constructor() {
            this.started = false;
            this.onresult = this.onerror = this.onend = null;
            recs.push(this);
        }
        start() {
            if (this.started) throw new Error('InvalidStateError');
            this.started = true;
            window.__listening++;
        }
        stop() { this.end(); }
        abort() { this.end(); }
        end() {
            this.started = false;
            setTimeout(() => { if (this.onend) this.onend(); }, 0);
        }
    }
    // 新版 Chrome 也有不加 webkit 的 SpeechRecognition（網站先用它）：兩個名字都換成假的
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeRecognition;
    const live = () => [...recs].reverse().find(r => r.started);
    window.__hear = (...texts) => {
        const r = live();
        if (!r || !r.onresult) return false;
        const result = texts.map(transcript => ({ transcript, confidence: 0.9 }));
        result.isFinal = true;
        r.onresult({ resultIndex: 0, results: [result] });
        return true;
    };
    // 出錯：和真的一樣，出錯之後這一次聽就結束了（onerror 之後 onend）
    window.__recError = code => {
        const r = live();
        if (!r) return;
        if (r.onerror) r.onerror({ error: code });
        r.end();
    };
};

let browser, site;
test.before(async () => {
    site = await serve();
    browser = await launch();
});
test.after(async () => {
    await browser.close();
    await site.close();
});

async function openSquat(frames, { chat = true, fake = true, ...view } = {}) {
    const { context, page } = await open(browser, frames, view);
    if (fake) await context.addInitScript(FAKE_RECOGNITION);
    else await context.addInitScript(() => { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; });
    await context.addInitScript(on => { try { localStorage.setItem('voiceChat', on ? '1' : '0'); } catch (e) { /* 測試環境存得了 */ } }, chat);
    await page.goto(site.base + 'index.html?workout=squat');
    await page.waitForFunction(() => /已就緒|失敗/.test(document.getElementById('poseStatus').textContent), null, { timeout: 60000 });
    return { context, page };
}
async function start(page) {
    await page.click('#startBtn');
    await page.waitForFunction(() => !document.getElementById('stage').hidden, null, { timeout: 10000 });
}
// 說一句話，等網站講出符合 pattern 的回答，回傳那一句
async function ask(page, text, pattern) {
    const before = await page.evaluate(() => window.__said.length);
    assert.equal(await page.evaluate(t => window.__hear(t), text), true, '在聽：' + text);
    await page.waitForFunction(([n, src]) => window.__said.slice(n).some(s => new RegExp(src).test(s)), [before, pattern.source], { timeout: 5000 });
    return page.evaluate(([n, src]) => window.__said.slice(n).find(s => new RegExp(src).test(s)), [before, pattern.source]);
}

test('叫「教練」：幾下了、開始／停止錄影、換動作、打開影子、我做得怎樣、你會什麼、再說一次、結束；沒叫教練不理', async () => {
    const { context, page } = await openSquat(SQUAT);
    await start(page);
    await page.waitForFunction(() => window.__listening >= 1 && !document.getElementById('voiceChatChip').hidden, null, { timeout: 5000 });
    await page.waitForFunction(() => document.getElementById('hudReps').textContent === '3', null, { timeout: 60000 });
    await page.waitForTimeout(500);
    // 沒叫教練：不理
    const n = await page.evaluate(() => window.__said.length);
    await page.evaluate(() => window.__hear('幾下了'));
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(k => window.__said.slice(k).filter(s => /深蹲 \d+ 下/.test(s)).length, n), 0, '沒叫教練不回答');
    // 幾下了：和儀表板一樣（有目標時還差幾下）
    assert.match(await ask(page, '教練，幾下了？', /^深蹲 3 下/), /^深蹲 3 下(，還差 \d+ 下)?$/);
    assert.match(await page.textContent('#gestureNote'), /🎤 教練，幾下了？ → 深蹲 3 下/);
    // 錄影：開始、停止（和手勢、大圓鈕一樣）
    await ask(page, '教練開始錄影', /^開始錄影$/);
    await page.waitForFunction(() => document.getElementById('recordBtn').classList.contains('recording'), null, { timeout: 5000 });
    await ask(page, '教練 換伏地挺身', /^錄影中不能換動作，先停止錄影$/);
    await ask(page, '教練停止錄影', /^停止錄影$/);
    await page.waitForFunction(() => !document.getElementById('recordBtn').classList.contains('recording'), null, { timeout: 5000 });
    // 換動作、影子；第一種猜法沒聽到「教練」，第二種有也算
    await page.evaluate(() => window.__hear('交聯換伏地挺身', '教練換伏地挺身'));
    await page.waitForFunction(() => document.getElementById('demoBtnText').textContent === '伏地挺身', null, { timeout: 5000 });
    await page.waitForFunction(() => window.__said.includes('換成伏地挺身'), null, { timeout: 5000 });
    await ask(page, '教練打開影子', /^影子打開了/);
    assert.equal(await page.isChecked('#shadowToggle'), true);
    await ask(page, '叫練我做得怎樣', /^還沒有做完一下，做完再問我$/);
    assert.equal(await ask(page, '教練你會什麼', /^先叫我/), HELP_TEXT);
    assert.equal(await ask(page, '教練再說一次', /^先叫我/), HELP_TEXT);
    await ask(page, '教練今天天氣好嗎', /^我聽不懂/);
    // 結束：和按「結束」一樣，看總結、不再聽
    await page.evaluate(() => window.__hear('教練結束'));
    await page.waitForFunction(() => document.getElementById('stage').hidden && !document.getElementById('summary').hidden, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => window.__recs.some(r => r.started)), false, '關鏡頭就不聽');
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('關著不聽；開著鏡頭中途打開就開始聽；沒允許麥克風就停、寫出原因', async () => {
    const { context, page } = await openSquat(SQUAT, { chat: false });
    assert.equal(await page.isChecked('#voiceChatToggle'), false);
    await start(page);
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__recs.length), 0, '關著不聽');
    assert.equal(await page.isVisible('#voiceChatChip'), false);
    // 回首頁打開（會記住）再開鏡頭
    await page.click('#stopBtn');
    await page.waitForFunction(() => document.getElementById('stage').hidden, null, { timeout: 10000 });
    await settings(page, () => page.check('#voiceChatToggle'));
    assert.equal(await page.evaluate(() => localStorage.getItem('voiceChat')), '1');
    await start(page);
    await page.waitForFunction(() => window.__listening >= 1, null, { timeout: 5000 });
    // 沒允許麥克風：停下來、寫原因
    await page.evaluate(() => window.__recError('not-allowed'));
    await page.waitForFunction(() => /沒有允許使用麥克風/.test(document.getElementById('gestureNote').textContent), null, { timeout: 5000 });
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__recs.some(r => r.started)), false, '不再重新開始聽');
    assert.equal(await page.isVisible('#voiceChatChip'), false);
    assert.deepEqual(page.errors, []);
    await context.close();
});

test('瀏覽器不支援語音辨識：開關不能勾、寫出原因；320 寬、axe-core', async () => {
    const { context, page } = await openSquat(SQUAT, { chat: true, fake: false, width: 320, height: 640, mobile: true });
    assert.equal(await page.isDisabled('#voiceChatToggle'), true);
    assert.equal(await page.isChecked('#voiceChatToggle'), false);
    assert.match(await page.textContent('#voiceChatNote'), /不能語音辨識/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await settings(page, async () => assert.deepEqual(await violations(page, '#settingsScreen'), []));
    await start(page);
    await page.waitForTimeout(500);
    assert.equal(await page.isVisible('#voiceChatChip'), false);
    assert.deepEqual(page.errors, []);
    await context.close();
});
