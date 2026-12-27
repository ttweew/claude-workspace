// 錄影日的結果 → 報告、簡報要填的字（tools/exam-report.mjs，12/26）：模擬的人錄的假實測檔（exam-sets.mjs），一個 zip、幾個 json、兩份專家評分、問卷、一個壞掉的
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { examSet } from './exam-sets.mjs';
import { main } from '../tools/exam-report.mjs';
import { makeZip } from '../js/data/zip.js';
import { ratingText } from '../js/data/ratings.js';
import { analyzeOne } from '../js/data/report-core.js';
import { ASKS, surveyText } from '../js/data/survey.js';
import { syntheticSet } from './synthetic-sets.mjs';

const PLAN = [['A', true, 6, 1], ['B', false, 5, 5]];

test('資料夾裡的 zip、json、評分檔一起算；每一張表、簡報那一頁的數字；壞掉的、還沒錄的說出來', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'exam-')), sets = [];
    try {
        for (const [s, coach, a, c] of PLAN) sets.push(examSet(s, 'try1', { wrong: a, minute: 1 }), examSet(s, 'try2', { wrong: 3, coach, minute: 2 }), examSet(s, 'try3', { wrong: c, minute: 3 }));
        const place = examSet('A', 'side200', { minute: 9 }), tired = examSet('B', 'tired', { workout: 'pushup', reps: 10, fade: 4, minute: 10 });
        // A 的三組在 zip 裡，B 的在子資料夾，擺法直接放
        const zip = await makeZip(sets.slice(0, 3).map(f => ({ name: f.name, blob: new Blob([f.text]) })));
        await writeFile(join(dir, 'A.zip'), Buffer.from(await zip.arrayBuffer()));
        await mkdir(join(dir, 'B'));
        for (const f of sets.slice(3)) await writeFile(join(dir, 'B', f.name), f.text);
        await writeFile(join(dir, place.name), place.text);
        await writeFile(join(dir, tired.name), tired.text);
        await writeFile(join(dir, 'broken.json'), '{"meta":');
        await writeFile(join(dir, '說明.txt'), '不是錄製檔');
        // 問卷（12/27）：LINE 匯出的整段聊天，夾著兩份結果；第二個檔案裡同一個人又傳了一次、還有一份不完整的
        const poll = (code, sus, did, note = '') => surveyText({ code, sus, note, asks: Object.fromEntries(ASKS.map(a => [a.id, a.options[0]])) }, { did, phone: 'iOS 18.2 · Safari 18' });
        await writeFile(join(dir, 'LINE.txt'), '14:02 小明 ' + poll('AAAA', [5, 1, 5, 1, 5, 1, 5, 1, 5, 1], '深蹲 5 下', '字太小') + '\n14:03 小華 等一下一起吃飯\n14:05 小華 ' + poll('BBBB', Array(10).fill(3), '深蹲 6 下'));
        await writeFile(join(dir, 'B', '補.txt'), poll('BBBB', Array(10).fill(3), '深蹲 6 下') + '\n【試用問卷】 CCCC');
        // 兩位專家照真的對錯按；T2 每一組的最後一下和 T1 不一樣
        const ends = new Map();
        for (const [i, f] of sets.entries()) if (i % 3 !== 1) ends.set(PLAN[Math.floor(i / 3)][0] + (i % 3 + 1), (await analyzeOne(f.text)).items.map(x => x.end));
        const rated = (rater, last) => ratingText({ rater, workout: 'squat', videos: PLAN.flatMap(([s, , a, c]) => [[1, a], [3, c]].map(([trial, wrong]) => ({
            name: s + trial + '.mp4', size: 1, marks: ends.get(s + trial).map((t, i) => ({ t: t + 6, label: (i < wrong) !== (last && i === 9) ? 'lean' : 'good' }))
        }))) });
        await writeFile(join(dir, 'ratings_T1.json'), rated('T1', false));
        await writeFile(join(dir, 'ratings_T2.json'), rated('T2', true));

        const out = join(dir, '結果.md'), text = await main([dir, '--out', out]);
        assert.equal(await readFile(out, 'utf8'), text);
        const has = line => assert.ok(text.includes(line), '要有「' + line + '」\n' + text);
        has('# 錄影日的結果（8 組、2 份專家評分、2 份問卷；');
        // 兩個人都蹲到平行，只是上身前傾：主要的尺（度數）看不出來，做對的比例看得出來，兩個都要寫（12/27）
        const line = name => (text.split('\n').find(l => l.startsWith('| ' + name + ' |')) || '').split(' | ').slice(1);
        const [yes, no] = ['第 2 組有提示', '第 2 組也不提示（對照）'].map(line);
        assert.deepEqual([yes[0], ...yes.slice(3)], ['1', '40% → 90%', '+50% |']);
        assert.deepEqual([no[0], ...no.slice(3)], ['1', '50% → 50%', '0% |']);
        for (const l of [yes, no]) assert.match(l[1] + '｜' + l[2], /^[0-2](\.\d)?° → [0-2](\.\d)?°｜-?[01](\.\d)?°$/);
        has('做對的比例（那篇研究用這個，我們當第二把尺）：有提示的人多進步 50 個百分點，靠運氣也有 50% 的機會差這麼多');
        // 專家：40 下裡 T2 有 4 下和 T1 不一樣；一半一半的不算過半數，剩 36 下，網站都對
        has('| 網站和專家（過半數） | 36 | 100% | 1.00 |');
        has('| 專家彼此 | 40 | 90% | 0.8');
        has('- 專家看到的每一下，網站都數到了');
        // 95% 範圍（12/27，照人重抽）：全部一樣時只說得出「至少約」；一邊只有一個人時，多進步多少說不出範圍
        has('- 換一批人，網站和專家看法一樣的 95% 範圍：至少約 91.7%');
        has('- 換一批人，SUS 平均的 95% 範圍：50～100 分');
        assert.ok(!text.includes('多進步幾個百分點，95% 範圍') && !text.includes('多蹲低幾度，95% 範圍'), text);
        has('**深蹲**（受測者 A）：錄了 1 種擺法，1 組裡 1 組次數剛好（100%）');
        has('| 側面 | —（論文 0%） | —（論文 28.6%） | 5 下（論文 36.4%） | —（論文 23.8%） |');
        has('| 2 人 | 75 分 | 35.4 | 50～100 | 2／2 | 2／2 | 1／2 支手機 |');
        has('- 好不好用（SUS）：平均 75 分（2 人，最低 50、最高 100，標準差 35.4）');
        has('- 字太小');
        has('做到做不動的，每一組都說得出累。');
        has('- 受測者 B 伏地挺身 10 下：變慢 ');
        has('- 沒有讀到：1 份問卷不完整，沒有算');
        assert.ok(!/小明|小華|吃飯/.test(text), '聊天的內容、名字不會印出來');
        has('- 人數：2 位');
        has('- 做對的比例多了：50%；對照的人：0%');
        assert.match(text, /- 第 3 組的大腿比第 1 組低了：-?[01](\.\d)?°；對照的人：-?[01](\.\d)?°/);
        has('- 12 種擺法裡，數對的有：1 種（深蹲，只錄了 1 種）');
        has('- 網站和專家：100%；專家彼此：90%');
        has('- 沒有讀到：broken.json：檔案壞了，讀不出來');
        assert.ok(!text.includes('說明.txt'), '沒有問卷的文字檔不管');
        assert.ok(!/undefined|NaN|null|\n{3,}/.test(text), text);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

// 每個人撐三次棒式（12/28）：兩支手機的檔案放在同一個資料夾，AI 和規則考同一批；重錄的只算最後一次
test('AI 第一次考：做對、故意做錯的每一下，和規則並排；棒式每個人偏幾公分、門檻要不要換', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'exam-'));
    try {
        const again = (text, minute) => { const r = JSON.parse(text); r.meta.startedAt = '2027-01-02T05:' + minute + ':00.000Z'; return JSON.stringify(r); };
        for (const code of ['I', 'J', 'K']) for (const c of ['good', 'sag', 'pike']) await writeFile(join(dir, code + c + '.json'), again(syntheticSet(code, 'plank', c).text, '10'));
        await writeFile(join(dir, 'Igood2.json'), again(syntheticSet('I', 'plank', 'good', 2).text, '30'));
        for (const c of ['good', 'lean', 'heel']) await writeFile(join(dir, 'Isquat' + c + '.json'), syntheticSet('I', 'squat', c).text);
        const text = await main([dir]);
        // 深蹲 10＋5＋5 下、棒式 3 個人各 3 次；故意做錯的 10 下加 6 次
        assert.match(text, /- AI 第一次考，全部：\d+／29（[\d.]+%，95% 範圍 .+）；規則 \d+／29（[\d.]+%，95% 範圍 .+）/);
        assert.match(text, /- AI 第一次考，故意做錯的：\d+／16（/);
        assert.ok(text.includes('**棒式的門檻要不要調**'), text);
        for (const code of ['I', 'J', 'K']) assert.match(text, new RegExp('\\| ' + code + ' \\| [\\d.]+ 公分／[\\d.]+ 公分 \\| [\\d.]+ 公分 \\| [\\d.]+ 公分 \\|'));
        assert.ok(text.includes('- 不換：三次都錄到的只有 3 個人，至少要 6 個'), text);
        assert.ok(text.includes('- 重錄過 1 組，只算最後一次'), text);
        assert.ok(!/undefined|NaN|null/.test(text), text);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test('空的資料夾照樣印得出來，每一段都說沒有；忘了寫資料夾會說怎麼用', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'exam-'));
    try {
        const text = await main([dir]);
        for (const line of ['沒有「提示有沒有用」的錄製檔。', '沒有專家的評分檔。', '沒有「手機怎麼擺」的錄製檔。', '沒有「做對、故意做錯」的錄製檔。', '沒有「做到累」的錄製檔。', '沒有問卷。', '- 人數：0 位']) assert.ok(text.includes(line), line + '\n' + text);
        assert.ok(!/undefined|NaN|null/.test(text), text);
        await assert.rejects(main([]), /用法：node tools\/exam-report\.mjs/);
        await assert.rejects(main([dir, '--out']), /用法/);
        await assert.rejects(main([join(dir, '沒有')]), /ENOENT/);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});
