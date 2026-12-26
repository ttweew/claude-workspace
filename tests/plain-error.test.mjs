// 瀏覽器的英文錯誤 → 中文說明（js/platform/plain-error.js，12/26）
import test from 'node:test';
import assert from 'node:assert/strict';
import { plainError } from '../js/platform/plain-error.js';

test('下載失敗：三家瀏覽器的英文錯誤都換成同一句中文', () => {
    const say = '檔案下載不了，請檢查網路';
    for (const m of ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.',
        'Failed to fetch dynamically imported module: https://x/y.js', 'Importing a module script failed.', 'error loading dynamically imported module: https://x/y.js']) {
        assert.equal(plainError(new TypeError(m)), say, m);
    }
});

test('網站自己寫的中文說明、別的錯誤：照原來的；沒有說明也不會是空的', () => {
    assert.equal(plainError(new Error('影片跳到 3.00 秒超過 10 秒')), '影片跳到 3.00 秒超過 10 秒');
    assert.equal(plainError(new Error('x is not a function')), 'x is not a function');
    for (const odd of [null, undefined, '', {}, new Error('')]) assert.ok(plainError(odd).length > 0, String(odd));
    assert.equal(plainError('字串'), '字串');
});
