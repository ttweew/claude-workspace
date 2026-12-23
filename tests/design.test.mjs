// 設計標準（docs/design-plan.md「第二輪」，12/22）：樣式表裡的字級、圓角、動畫時間、滑鼠效果照固定的幾種，新的樣式不會又長回一堆不一樣的數字
// 真的在瀏覽器裡量的（按鈕多大、有沒有落單的字、載入會不會跳）在 tests/browser/detail.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { splitUnits } from '../js/ui/nowrap.js';

const ROOT = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, ROOT), 'utf8');
const CSS = readdirSync(new URL('css/', ROOT)).filter(f => f.endsWith('.css'));
const PAGES = readdirSync(ROOT).filter(f => f.endsWith('.html'));

// 樣式表 → 每一條規則 { file, line, media（外面包的 @media，沒有是 ''）, selector, body }；註解拿掉、行號不變
function rules(file) {
    const text = read('css/' + file).replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' '));
    const out = [], stack = [];
    let at = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '{') {
            stack.push({ head: text.slice(at, i).trim().replace(/\s+/g, ' '), start: i + 1, line: text.slice(0, i).split('\n').length, inner: false });
            if (stack.length > 1) stack[stack.length - 2].inner = true;
            at = i + 1;
        } else if (text[i] === '}') {
            const r = stack.pop();
            if (!r.inner) out.push({ file, line: r.line, media: stack.map(s => s.head).filter(h => h.startsWith('@media')).join(' '), selector: r.head, body: text.slice(r.start, i) });
            at = i + 1;
        } else if (text[i] === ';' && !stack.length) at = i + 1;
    }
    return out;
}
const ALL = CSS.flatMap(rules);
const where = r => r.file + ':' + r.line + ' ' + r.selector;

test('讀得到樣式表的每一條規則（量的方法沒有壞）', () => {
    assert.ok(ALL.length > 400, String(ALL.length));
    assert.ok(ALL.some(r => r.selector === '.workout-btn:hover' && r.media.includes('hover')), '包在 @media 裡的也讀得到');
});

test('字級只用固定的幾種（導覽列和圖裡的字例外）', () => {
    const OK = [12, 14, 16, 18, 22, 28];
    // 導覽列：老師 10/12 回饋字要大，填滿格子；圖裡的字（fill 上色的）照圖的比例，不是螢幕上的像素
    const EXCEPT = /\.nav-links a|\.demo-chip text|\.fig-|\.rep-tick|\.rep-peak/;
    const bad = ALL.filter(r => !EXCEPT.test(r.selector)).flatMap(r => [...r.body.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].filter(m => !OK.includes(Number(m[1]))).map(m => where(r) + ' ' + m[1]));
    assert.deepEqual(bad, []);
});

test('圓角只用固定的幾種', () => {
    const OK = [0, 2, 8, 12, 16, 24, 999];
    const bad = ALL.flatMap(r => [...r.body.matchAll(/border-radius:\s*([^;]+)/g)].flatMap(m => [...m[1].matchAll(/(\d+)px/g)].map(n => Number(n[1])).filter(n => !OK.includes(n)).map(n => where(r) + ' ' + n)));
    assert.deepEqual(bad, []);
});

test('動畫時間、曲線只用四種時間、一條曲線（css 變數）', () => {
    // 例外：進度條流動的亮光（一直重複，不是「變過去」）、換頁淡入（假元素拿不到變數）、進度條收起來前先停 0.6 秒讓人看到「好了」
    const bad = ALL.filter(r => !r.selector.startsWith('::view-transition')).flatMap(r => [...r.body.matchAll(/(?:^|[;\s])(transition|animation)(-duration)?:\s*([^;]+)/g)]
        .map(m => m[3].replace(/shimmer 1\.4s linear infinite|ease 0\.6s|var\(--ms-delay, 0s\)/g, '')).filter(v => /\d(?:ms|s)\b|cubic-bezier/.test(v)).map(v => where(r) + ' ' + v));
    assert.deepEqual(bad, []);
    for (const name of ['--t-press', '--t-fast', '--t-move', '--t-enter', '--ease']) assert.ok(read('css/style.css').includes(name + ':'), name);
});

test('滑鼠移上去的效果都限定有滑鼠的裝置（手機點過之後才不會一直亮著）', () => {
    const bad = ALL.filter(r => r.selector.includes(':hover') && !/hover:\s*hover/.test(r.media)).map(where);
    assert.deepEqual(bad, []);
});

test('綠色只留給做對、完成、開著，還有骨架和角度的圖；紅色只留給做錯、太淺、錄影中、填錯', () => {
    // 名字看得出是狀態的，或是畫骨架、角度弧線的圖；其他的（按鈕、標題、外框）用粉筆白、灰色。真的要用新的，寫進來、說為什麼
    const GREEN = [/good|\bok\b|\.ok|done|\.on\b|better|goal|holding|\.std|rp-std|gauge-flash|\.go\b|record|rs-week/,   // 做對、完成、進步、破紀錄、做到每週目標
        /="true"|:checked/,                                                                                       // 開著（手機的開關也是綠色）
        /\.art-|\.wb-art|\.place-art|\.demo-(bones|head)|\.fig-joint/,                                           // 骨架、角度弧線的圖
        /^:root$|^::selection$|^\.rp-col$|\.sw-side|#autoNote|^\.summary|\.rs-news svg|\.task-progress/];         // 每一下的長條（沒做錯的）、側面拍（角度準）、這次運動做完了
    const RED = [/shallow|wrong|invalid|error|recording|\.stop|\.final|#countdown\.go|^:root$/];
    // accent-color 是瀏覽器畫的勾選框打勾時的顏色（勾起來＝完成、開著）
    const uses = re => ALL.filter(r => re.test(r.body.replace(/accent-color:[^;]*/g, '')));
    const bad = (list, ok) => list.filter(r => !r.selector.split(',').every(s => ok.some(re => re.test(s.trim())))).map(where);
    const green = uses(/var\(--accent\)|#3DC98A|rgba\(61, ?201, ?138/i), red = uses(/var\(--danger\)|#FF5C5C|rgba\(255, ?92, ?92/i);
    assert.ok(green.length > 30 && red.length > 15, green.length + ' ' + red.length);
    assert.deepEqual(bad(green, GREEN), []);
    assert.deepEqual(bad(red, RED), []);
});

test('按鈕按下去有反應；瀏覽器自己畫的選單、勾選框、捲軸是深色', () => {
    const style = rules('style.css');
    const press = style.find(r => r.selector.startsWith('button:active'));
    assert.ok(press && /scale:\s*0\.97/.test(press.body), '按下去縮 3%');
    // 有自己的 transition 的按鈕會蓋掉共用的：要記得也寫 scale，不然按下去是「跳」過去的
    const bad = style.filter(r => /(^|[\s,])(button|\.[\w-]*btn[\w-]*)([\s,.:\[]|$)/.test(r.selector) && /(^|[;\s])transition:/.test(r.body) && !/none|scale/.test(r.body.match(/transition:\s*([^;]+)/)[1])).map(where);
    assert.deepEqual(bad, []);
    assert.match(style.find(r => r.selector === ':root').body, /color-scheme:\s*dark/);
});

test('換頁淡入的那一行直接寫在每一頁、在樣式表前面（放在 css 檔裡瀏覽器太早判斷，一次都不會淡入）', () => {
    for (const f of PAGES) {
        const html = read(f), at = html.indexOf('<style>@view-transition { navigation: auto; }</style>');
        assert.ok(at > 0 && at < html.indexOf('<link rel="stylesheet"'), f);
    }
    assert.ok(!CSS.some(f => /@view-transition/.test(read('css/' + f))));
});

// text-wrap 是合起來寫的（要不要換行＋怎麼換）：只想要「換得漂亮」時寫它，會把外面的 white-space: nowrap 蓋掉，手機上的數字表整欄被擠成直的（12/23 找到）
test('換行的樣子只寫 text-wrap-style，不寫 text-wrap（會讓不換行的表格變成換行）', () => {
    for (const f of CSS) assert.doesNotMatch(read('css/' + f).replace(/\/\*[\s\S]*?\*\//g, ''), /text-wrap\s*:/, f);
});

test('每一頁都有：跳到主要內容、分享預覽（標題、一句話、圖）、按下去的反應', () => {
    assert.equal(PAGES.length, 10);
    for (const f of PAGES) {
        const html = read(f);
        assert.match(html, /<body>\s*<a class="skip-link" href="#content">跳到主要內容<\/a>/, f + '：第一個就是跳過導覽列');
        assert.equal([...html.matchAll(/ id="content" tabindex="-1"/g)].length, 1, f);
        assert.match(html, /src="(\/claude-workspace\/)?js\/ui\/touch\.js"/, f);
        const meta = name => (html.match(new RegExp('<meta property="og:' + name + '" content="([^"]+)">')) || [])[1];
        assert.equal(meta('title'), html.match(/<title>([^<]+)<\/title>/)[1], f + '：預覽的標題和分頁標題一樣');
        assert.ok(meta('description').length >= 15, f);
        assert.equal(meta('image'), 'https://ttweew.github.io/claude-workspace/icons/og.png', f + '：圖的網址要完整，LINE 才抓得到');
        assert.equal(meta('url'), 'https://ttweew.github.io/claude-workspace/' + (f === 'index.html' ? '' : f), f);
    }
    // 圖真的是寫的那個大小（PNG 檔頭第 16～23 個位元組是寬、高）
    const png = readFileSync(new URL('icons/og.png', ROOT));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    assert.ok(png.length < 300 * 1024, '太大的圖 LINE 會等很久');
});

test('數字和單位不拆開：包起來的是「數字＋單位」，字一個都沒變', () => {
    const nb = text => splitUnits(text).filter(p => p.nb).map(p => p.text);
    assert.deepEqual(nb('深蹲 10 下：到位 7、再低一點 3'), ['10 下']);
    assert.deepEqual(nb('最低 85°、平均 88.5°，每下約 2.3 秒；和示範動作相似 98%'), ['85°', '88.5°', '2.3 秒', '98%']);
    assert.deepEqual(nb('10 下裡有 9 下，撐了 0:26，離 2～3 公尺'), ['10 下', '9 下', '3 公尺']);
    assert.deepEqual(nb('沒有數字'), []);
    for (const text of ['深蹲 10 下 → 棒式 20 秒', '', '3 下', '12/22 做了 5 次', '每格 33 毫秒、每秒 30 格']) {
        assert.equal(splitUnits(text).map(p => p.text).join(''), text);
    }
});
