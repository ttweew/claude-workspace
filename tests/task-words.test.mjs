// 實測任務卡寫的按鈕、開關，網站上真的有（12/24）：介面改了名字、卡片忘了改，錄影那天組員照著找會找不到
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const text = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
const scripts = dir => readdirSync(new URL('../' + dir, import.meta.url), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? scripts(dir + e.name + '/') : e.name.endsWith('.js') ? [dir + e.name] : []));

// 不是網站上的字：主持人講的話、手機「檔案」App 的資料夾、手機相機的設定和 Google Drive 的分享選項、會跟著代號和數字變的
const OTHERS = ['照你平常的樣子，做 10 下深蹲。', '平常有沒有在練深蹲或重訓', '照你平常的速度一直做，做到撐不起來為止。頭暈、哪裡痛就馬上停。', '照它說的改', '下載項目', '設定 → 相機 → 格式', '最相容', '知道連結的任何人', '實測 · 受測者 A', '有 35% 的時間看不到腳'];

test('任務卡引號裡的字，在網站的畫面上都找得到', () => {
    const help = read('help.html'), cards = text(help.slice(help.indexOf('id="testdayTitle"'), help.indexOf('id="placeReset"')));
    const words = [...new Set([...cards.matchAll(/「([^「」]{2,40})」/g)].map(m => m[1]))].filter(w => !OTHERS.includes(w));
    assert.ok(words.length > 40, '只找到 ' + words.length + ' 個：卡片的位置變了？');
    const pages = readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.html') && f !== 'help.html').map(f => text(read(f)));
    // 使用說明自己的標題（主持人卡、受測者卡…）、按鈕（複製檢查結果）；程式裡的註解不算
    const own = [...help.matchAll(/<(h[23]|button)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(m => text(m[2])), code = scripts('js/').map(f => read(f).replace(/^\s*\/\/.*$/gm, ''));
    const all = [...pages, ...own, ...code];
    assert.deepEqual(words.filter(w => !all.some(s => s.includes(w))), []);
});
