// 正式網站的檢查（tests/live/site.mjs，12/27）：要連網路的部分在 GitHub 上跑，這裡只考不用網路的
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fingerprints, sources, version } from './live/sources.mjs';

globalThis.location ??= { search: '' };
const config = await import('../js/config.js');
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const SITE = 'https://ttweew.github.io/claude-workspace/';

test('sw.js 有指紋的每一個檔案都知道去哪裡下載，而且那個網址離線功能真的會存', () => {
    const sw = read('sw.js'), files = fingerprints(sw);
    assert.equal(files.size, (sw.match(/'[0-9a-f]{64}'/g) || []).length);   // 一個都沒漏掉
    assert.ok(files.size >= 16);
    const kept = [...sw.matchAll(/^\s*\/(\^https:.+)\/,?$/gm)].map(m => new RegExp(m[1]));
    assert.ok(kept.length >= 5);
    for (const name of files.keys()) {
        const urls = sources(name, SITE, config);
        assert.ok(urls.length, name + ' 沒有下載來源');
        for (const url of urls) assert.ok(url.endsWith('/' + name) && (url.startsWith(SITE + 'models/yolo/') || kept.some(r => r.test(url))), url);
    }
    // MediaPipe、LiteRT 都有兩個來源：一個壞了還有另一個
    assert.equal(sources('vision_bundle.mjs', SITE, config).length, 2);
    assert.equal(sources('litert_wasm_internal.wasm', SITE, config).length, 2);
    assert.deepEqual(sources('沒有這個檔案', SITE, config), []);
});

test('讀得出網站上是哪一版（發布時加的版本號），專案裡的檔案沒有版本號', () => {
    assert.equal(version('<script type="module" src="js/pages/main.js?v=59b35632"></script>'), '59b35632');
    assert.equal(version(read('index.html')), '');
    assert.equal(version(''), '');
});

test('發布完會自己檢查：live.yml 等的那個工作，名字和 deploy.yml 一樣', () => {
    const live = read('.github/workflows/live.yml'), name = read('.github/workflows/deploy.yml').match(/^name: (.+)$/m)[1].trim();
    assert.ok(live.includes("workflows: ['" + name + "']"));
    // 用的 Playwright、套件的日期和 test.yml 一樣，換新版時不會漏掉一邊
    const other = read('.github/workflows/test.yml');
    for (const re of [/playwright@1\.\d+\.\d+/g, /npm_config_before: '[\d-]+'/g, /container: \S+/g]) assert.deepEqual(live.match(re), other.match(re));
});
