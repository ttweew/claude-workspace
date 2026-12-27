// 「提示有沒有用」要幾個人（tools/power.mjs，12/27）：真的沒有用時不會亂說、度數比做對的比例看得出來；docs/january-plan.md 抄的數字是同一支程式印的
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WHO, levelOfRatio, noiseOf, randomOf, simulate } from '../tools/power.mjs';

test('模擬：同樣的設定每次一樣；提示沒有用時兩把尺都很少說有用；有用時度數看得出來的多很多', () => {
    const novice = { ...WHO[0], n: 12, runs: 400 };
    assert.deepEqual(simulate({ ...novice, gain: 8 }), simulate({ ...novice, gain: 8 }));
    const none = simulate({ ...novice, gain: 0 }), some = simulate({ ...novice, gain: 8 });
    assert.ok(none.degrees <= 0.08 && none.share <= 0.08, '沒有用卻說有用：' + JSON.stringify(none));
    assert.ok(some.degrees > 0.8 && some.share < 0.4, JSON.stringify(some));
    // 提示讓人低 8°：量到的也差不多低 8°（本來就快到平行的人不會再低那麼多，所以少一點）
    assert.ok(some.lower > 6 && some.lower <= 8.5, String(some.lower));
});

test('固定的亂數：0～1 之間平均分布，常態的平均 0、標準差 1', () => {
    const { next, normal } = randomOf(1), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
    const flat = Array.from({ length: 20000 }, next), bell = Array.from({ length: 20000 }, normal), m = mean(bell);
    assert.ok(flat.every(x => x >= 0 && x < 1) && Math.abs(mean(flat) - 0.5) < 0.01);
    assert.ok(Math.abs(m) < 0.02 && Math.abs(Math.sqrt(mean(bell.map(x => (x - m) ** 2))) - 1) < 0.02);
});

test('正面拍的：屁股降到站直的 44% 就是大腿和地面平行，降得越低度數越小；沒有錄製檔的資料夾是 null', async () => {
    assert.ok(Math.abs(levelOfRatio(0.4415)) < 0.1);
    assert.ok(levelOfRatio(0.6) > levelOfRatio(0.5) && levelOfRatio(0.4) < 0 && Number.isFinite(levelOfRatio(1.2)));
    const dir = await mkdtemp(join(tmpdir(), 'power-'));
    try { assert.equal(await noiseOf([dir]), null); } finally { await rm(dir, { recursive: true, force: true }); }
});

test('docs/january-plan.md 的表是這支程式印的（抽 12 個人的三列對，16 個人的太久）', async () => {
    const doc = await readFile(new URL('../docs/january-plan.md', import.meta.url), 'utf8'), whole = x => Math.round(x * 100) + '%';
    for (const who of WHO) {
        const cells = (doc.split('\n').find(l => l.startsWith('| ' + who.name + '（') && l.includes('| 12 人 |')) || '').split(' | ').slice(2).map(c => c.replace(' |', ''));
        assert.deepEqual(cells, [5, 8, 12, 0].map(gain => { const r = simulate({ ...who, gain, n: 12 }); return whole(r.degrees) + '／' + whole(r.share); }), who.name);
    }
});
