// 舊的 iPhone 也打得開（12/24）：網站寫支援 iOS 15 以上（help.html、js/platform/support.js），iOS 15 看不懂的寫法不能用
//   為什麼要這一項：12/22～12/24 首頁有一行往回看的正規表示式，iOS 16.4 以前一讀到就整個檔案不執行，首頁的按鈕全部沒反應。
//   瀏覽器測試只有 Chromium，抓不到；這裡直接看程式怎麼寫的
// 捷徑：只擋列出來的這些。要真的確定，還是要有人用舊的 iPhone 打開
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { splitSay } from '../js/ui/place-guide.js';

const root = new URL('../', import.meta.url);
const files = ['sw.js', ...readdirSync(new URL('js/', root), { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'js/' + f), ...readdirSync(root).filter(f => f.endsWith('.html'))];
// 寫法、從哪一版 iOS 才有。前四個是整個檔案讀不下去，其他是跑到那一行才壞
const TOO_NEW = [
    [/\(\?<[=!]/, '往回看的正規表示式', '16.4'],
    [/\/v[;,.)]/, '正規表示式的 v', '17'],
    [/\bstatic\s*\{/, 'class 裡的 static { }', '16.4'],
    [/\bimport\b[^;]*\bwith\s*\{/, 'import … with', '17.2'],
    [/\.at\(\s*-?\d/, '陣列的 .at()', '15.4'],
    [/\.(findLast|findLastIndex)\(/, 'findLast', '15.4'],
    [/\bObject\.hasOwn\(/, 'Object.hasOwn', '15.4'],
    [/\bstructuredClone\(/, 'structuredClone', '15.4'],
    [/\.(toSorted|toReversed|toSpliced)\(/, 'toSorted、toReversed、toSpliced', '16'],
    [/\bObject\.groupBy\(|\bMap\.groupBy\(/, 'groupBy', '17.4'],
    [/\bPromise\.withResolvers\(/, 'Promise.withResolvers', '17.4'],
    [/\brandomUUID\(/, 'randomUUID', '15.4'],
    [/\bAbortSignal\.(timeout|any)\(/, 'AbortSignal.timeout、any', '16'],
    [/\.checkVisibility\(/, 'checkVisibility', '17.4'],
    [/\bArray\.fromAsync\(/, 'Array.fromAsync', '16.4']
];

test('程式裡沒有 iOS 15 看不懂的寫法（註解不算）', () => {
    assert.ok(files.length > 120, String(files.length));
    const bad = [];
    for (const f of files) {
        readFileSync(new URL(f, root), 'utf8').split('\n').forEach((line, i) => {
            const code = line.replace(/^\s*(\/\/|\*|<!--).*$/, '').replace(/\s\/\/ .*$/, '');
            for (const [re, name, since] of TOO_NEW) if (re.test(code)) bad.push(f + ':' + (i + 1) + ' ' + name + '（iOS ' + since + ' 才有）');
        });
    }
    assert.deepEqual(bad, []);
});

test('擺手機的說明照逗號拆開，字一個都沒少', () => {
    assert.deepEqual(splitSay('手機往下斜了，立直一點'), ['手機往下斜了，', '立直一點']);
    for (const say of ['站好了', '側身站，才看得出蹲多深', '一，二，三', '停在逗號，', '']) assert.equal(splitSay(say).join(''), say);
    assert.equal(splitSay('一，二，三').length, 3);
});
