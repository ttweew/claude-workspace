// Zenodo 深蹲資料的工具（12/8，tools/zenodo-squat.mjs）：用示範動畫的火柴人做成資料集的 CSV 格式，不用 Zenodo 的真資料
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
    CLASSES, COLUMNS, MIN_FRAMES, PAD_S, parseCsv, frameSize, toRecording, parseAspect, analyzeFolder,
    viewRows, classRows, depthRows, aiRows, hipRows, reportLines, main
} from '../tools/zenodo-squat.mjs';
import { demoLandmarks } from './helpers.mjs';

// 資料集的 CSV：Frame（從 1 開始）＋ 33 個點各 x、y、z、v
const csv = frames => [COLUMNS.join(','), ...frames.map((f, i) => [i + 1, ...f.flatMap(p => [p.x, p.y, p.z, p.visibility])].join(','))].join('\n') + '\n';
// 一下深蹲：站直 → 蹲到底 → 站直（80 格）；yaw：身體轉向鏡頭（0 側面、1 正面），示範動畫的座標是 4:3 的畫面
const squat = (yaw = 0, n = 80) => Array.from({ length: n }, (_, i) => demoLandmarks('squat', Math.sin(Math.PI * i / (n - 1)), { yaw }));
const FOUR_THREE = [4, 3];

test('Zenodo 深蹲：CSV 欄位、數字、Frame 連號都要對，被改過的不讀', () => {
    const good = parseCsv(csv(squat()));
    assert.equal(good.frames.length, 80);
    assert.equal(good.frames[0].length, 33);
    assert.deepEqual(Object.keys(good.frames[0][0]), ['x', 'y', 'z', 'visibility']);
    // Windows 的換行、檔頭的 BOM 照樣讀得懂
    assert.equal(parseCsv('﻿' + csv(squat()).replace(/\n/g, '\r\n')).frames.length, 80);

    const text = csv(squat());
    const [head, ...rows] = text.trim().split('\n');
    const edit = (r, fn) => [head, ...rows.map((row, i) => (i === r ? fn(row) : row))].join('\n');
    const bad = {
        '欄位少一個': [head.replace(',v_32', ''), ...rows].join('\n'),
        '欄位名字不對': [head.replace('x_0', 'constructor'), ...rows].join('\n'),
        '空的格子': edit(3, row => row.replace(/,[^,]+$/, ',')),
        'Infinity': edit(3, row => row.replace(/,[^,]+$/, ',Infinity')),
        'NaN': edit(3, row => row.replace(/,[^,]+$/, ',NaN')),
        '十六進位': edit(3, row => row.replace(/,[^,]+$/, ',0x1')),
        '少一個數字': edit(3, row => row.replace(/,[^,]+$/, '')),
        'Frame 跳號': edit(3, row => row.replace(/^\d+/, '99')),
        '可信度超過 1': edit(3, row => row.replace(/,[^,]+$/, ',1.5')),
        '座標太離譜': edit(3, row => row.replace(/^(\d+),[^,]+/, '$1,1000')),
        '格數太少': [head, ...rows.slice(0, MIN_FRAMES - 1)].join('\n')
    };
    for (const [why, t] of Object.entries(bad)) assert.ok(parseCsv(t).why, why + ' 應該不讀');
    assert.ok(parseCsv(null).why);
    assert.ok(parseCsv('').why);
});

test('Zenodo 深蹲：畫面寬高比、前後補站直不動的格子（和 EC3D 一樣 1.5 秒）、時間照每秒幾格', () => {
    assert.deepEqual(frameSize([16, 9]), { width: 1280, height: 720 });
    assert.deepEqual(frameSize([3, 2]), { width: 1080, height: 720 });
    const frames = parseCsv(csv(squat())).frames;
    const rec = toRecording(frames, { aspect: [16, 9], fps: 30 });
    const pad = Math.round(PAD_S * 30);
    assert.equal(rec.frames.length, 80 + 2 * pad);
    assert.deepEqual(rec.meta, { workout: 'squat', videoWidth: 1280, videoHeight: 720 });
    assert.equal(rec.frames[0].raw, frames[0]);
    assert.equal(rec.frames[pad + 79].raw, frames[79]);
    assert.equal(rec.frames.at(-1).raw, frames[79]);
    assert.equal(rec.frames[30].t, 1000);
    assert.equal(toRecording(frames, { fps: 60 }).frames[60].t, 1000);
    assert.ok(rec.frames.every(f => f.world === null));
    // --aspect：只認得「數字:數字」、寬高比在直拍 9:16 到 2.5 之間
    assert.deepEqual(parseAspect('16:9'), [16, 9]);
    assert.deepEqual(parseAspect('9:16'), [9, 16]);
    for (const t of ['1:9', '16x9', '16:0', 'constructor', '', undefined, '160:90']) assert.equal(parseAspect(t), null, String(t));
});

// 一個暫時的資料夾，照資料集的樣子放檔案
async function folder(files) {
    const dir = await mkdtemp(join(tmpdir(), 'zenodo-squat-'));
    for (const [name, text] of Object.entries(files)) {
        await mkdir(join(dir, name.split('/')[0]), { recursive: true });
        await writeFile(join(dir, name), text);
    }
    return dir;
}

test('Zenodo 深蹲：側面拍的深蹲數到 1 下、做對沒報錯；正面拍的只數次數（12/14 起）；檔名、資料夾不認得的跳過', async () => {
    const dir = await folder({
        '00_Standard/p01_Standard_01.csv': csv(squat(0)),
        '00_Standard/p02_Standard_01.csv': csv(squat(1)),
        // 檔名不對、放錯資料夾、壞掉的檔案：跳過、寫原因
        '00_Standard/constructor.csv': csv(squat(0)),
        '00_Standard/p01_GM_01.csv': csv(squat(0)),
        '01_Err_Shallow/p03_Shallow_01.csv': 'Frame,x_0\n1,0.5\n',
        '99_Other/p01_Standard_02.csv': csv(squat(0))
    });
    try {
        const data = await analyzeFolder(dir, { aspect: FOUR_THREE });
        assert.equal(data.results.length, 2);
        const side = data.results.find(r => r.subject === 'p01');
        const front = data.results.find(r => r.subject === 'p02');
        assert.equal(side.view, 'side');
        assert.equal(side.items.length, 1);
        assert.deepEqual(side.items[0].errors, []);
        assert.equal(side.items[0].depth, 'good');
        assert.equal(front.view, 'front');
        assert.equal(front.items.length, 1, '正面也數（網站，12/14）');
        assert.equal(front.items[0].front, true);
        assert.equal(front.items[0].depth, null);
        // 試算正面也數（12/9）：看屁股的高度，側面、正面都數到 1 下
        assert.equal(side.hip, 1);
        assert.equal(front.hip, 1);
        const why = Object.fromEntries(data.skipped.map(s => [s.file, s.why]));
        assert.equal(why['00_Standard/constructor.csv'], '檔名不對');
        assert.equal(why['00_Standard/p01_GM_01.csv'], '檔名不對');
        assert.match(why['01_Err_Shallow/p03_Shallow_01.csv'], /欄位不對/);
        assert.equal(why['02_Err_GoodMorning'], '沒有這個資料夾');
        // 不認得的資料夾根本不看
        assert.ok(!data.skipped.some(s => s.file.startsWith('99_Other')));
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

// 手寫的結果（網站算到的每一下）：不用跑算法，檢查報告怎麼數
const item = (errors = [], depth = 'good', min = 50, aux = {}) => ({ errors, depth, min, features: { lean: 20, heel: 1 }, ...aux });
const result = (folder, subject, items, view = 'side') => ({ folder, info: CLASSES.get(folder), subject, file: 'x.csv', view, items });

test('Zenodo 深蹲：報告的每一段（拍攝角度、判對、深度、只比剛好數到 1 下的、只寫代號）', () => {
    const results = [
        result('00_Standard', 'p01', [item()]),
        result('00_Standard', 'p01', [item(['heel'])]),
        result('00_Standard', 'p02', [], 'front'),
        result('00_Standard', 'p02', [item(), item()], 'oblique'),
        result('01_Err_Shallow', 'p03', [item([], 'close', 96)]),
        result('01_Err_Shallow', 'p03', [item([], 'good', 88)]),
        result('02_Err_GoodMorning', 'p04', [item(['lean'], 'good', 70)]),
        result('02_Err_GoodMorning', 'p04', [item(['lean', 'heel'], 'good', 72)]),
        result('02_Err_GoodMorning', 'p04', [item([], 'good', 70)]),
        result('02_Err_GoodMorning', 'p04', [], null),
        // 正面數的（12/14 起）：只算進「數到」，不比判對、深度
        result('00_Standard', 'p05', [item([], null, null, { front: true })], 'front'),
        result('02_Err_GoodMorning', 'p05', [item([], null, null, { front: true })], 'front')
    ];
    const views = viewRows(results);
    assert.deepEqual(views.map(r => r.subject), ['p01', 'p02', 'p03', 'p04', 'p05']);
    assert.deepEqual(views.find(r => r.subject === 'p05').counted, 2, '正面數的也算數到');
    assert.deepEqual(views.find(r => r.subject === 'p02'), { subject: 'p02', n: 2, views: { side: 0, oblique: 1, front: 1, none: 0 }, counted: 0 });
    assert.equal(views.find(r => r.subject === 'p04').views.none, 1);

    const rows = Object.fromEntries(classRows(results).map(r => [r.folder, r]));
    // 標準：5 下裡剛好數到 1 下的 3 下（1 下沒數到、1 下多數）；其中 1 下是正面數的，判對只比看角度數的 2 下：沒報錯的 1 下
    assert.deepEqual([rows['00_Standard'].n, rows['00_Standard'].one, rows['00_Standard'].front, rows['00_Standard'].judged, rows['00_Standard'].zero, rows['00_Standard'].many, rows['00_Standard'].right, rows['00_Standard'].clean], [5, 3, 1, 2, 1, 1, 1, 1]);
    assert.equal(rows['00_Standard'].errors.get('heel'), 1);
    assert.equal(rows['00_Standard'].people, 3);
    // 太淺：看深度，不算判對
    assert.equal(rows['01_Err_Shallow'].right, null);
    // 早安式：報了上身前傾才算判對（也報了別的錯照樣算；沒報錯的不算）
    assert.equal(rows['02_Err_GoodMorning'].right, 2);
    assert.equal(rows['02_Err_GoodMorning'].clean, 1, '正面數的那一下沒報錯，但沒判斷，不算');
    assert.deepEqual([rows['02_Err_GoodMorning'].one, rows['02_Err_GoodMorning'].front, rows['02_Err_GoodMorning'].judged], [4, 1, 3]);

    const depth = Object.fromEntries(depthRows(results).map(r => [r.folder, r]));
    assert.deepEqual(depth['01_Err_Shallow'].count, { good: 1, close: 1, shallow: 0 });
    assert.equal(depth['00_Standard'].n, 2, '深度只算看角度數的（正面數的沒有角度）');
    assert.deepEqual([depth['01_Err_Shallow'].low, depth['01_Err_Shallow'].high], [88, 96]);
    // 角度四捨五入，和網站運動中的提示一樣
    assert.equal(depthRows([result('00_Standard', 'p01', [item([], 'good', 47.5)])])[0].median, 48);

    // AI：只比有網站說法的（標準、早安式），太淺不比
    assert.deepEqual(aiRows(results).map(r => r.folder), ['00_Standard', '02_Err_GoodMorning']);

    const text = reportLines({ results, skipped: [{ file: 'a', why: '檔名不對' }] }, { aspect: [16, 9], fps: 30 }).join('\n');
    for (const s of ['受測者 5 位、12 下', '16:9', '每秒 30 格', '跳過 1 個（檔名不對）', '## 1. 拍攝角度', '12/14 起改看屁股、只數次數', '## 2.', '## 3. 深度', '## 4. 網站現在的 AI 模型',
        '| 標準 | 做對 | 3 | 5 | 3 | 1 | 1 | 1 | 1 | 腳跟離地 1 | 1／2（50%） |', '| 早安式 | 上身前傾 | 2 | 5 | 4 | 1 | 0 | 1 | 1 | 上身前傾 2、腳跟離地 1 | 2／3（66.7%） |', '| 太淺 | 2 | 1 | 1 | 0 | 96°（88～96°） |']) {
        assert.ok(text.includes(s), '報告裡要有：' + s);
    }
    // 一下都沒數到：AI 那一節寫沒有，不會壞掉
    assert.match(reportLines({ results: [result('00_Standard', 'p01', [], 'front')], skipped: [] }).join('\n'), /沒有數到的/);
});

test('Zenodo 深蹲：正面也數（看屁股的高度）：網站、試算每個檔應該剛好 1 下；試算 0 下、2 下以上、量不到分開數', () => {
    const withHip = (r, hip) => ({ ...r, hip });
    const results = [
        withHip(result('00_Standard', 'p01', [item()]), 1),
        withHip(result('00_Standard', 'p02', [], 'front'), 1),
        withHip(result('00_Standard', 'p02', [], 'front'), 0),
        withHip(result('00_Standard', 'p03', [item(), item()], 'oblique'), 2),
        withHip(result('00_Standard', 'p03', [], 'oblique'), null),
        withHip(result('02_Err_GoodMorning', 'p04', [], 'front'), 1),
        result('02_Err_GoodMorning', 'p04', [], 'front')
    ];
    const rows = Object.fromEntries(hipRows(results).map(r => [r.folder, r]));
    assert.deepEqual(rows['00_Standard'], { folder: '00_Standard', info: CLASSES.get('00_Standard'), n: 5, site: 1, one: 2, zero: 1, many: 1, none: 1 });
    assert.deepEqual([rows['02_Err_GoodMorning'].one, rows['02_Err_GoodMorning'].none], [1, 1], '沒有算的（hip 不是整數）當作量不到');
    assert.equal(rows['01_Err_Shallow'], undefined, '沒有的種類不列');
    const text = reportLines({ results, skipped: [] }).join('\n');
    for (const s of ['## 5. 正面也數：網站（邊做邊數）和試算（整組算完）', '網站：正面拍時看屁股往下多少', '低於 0.75 算蹲下、回到 0.9 以上算一下', '門檻是用 MM-Fit 選的',
        '| 標準 | 5 | 1／5（20%） | 2／5（40%） | 1 | 1 | 1 |', '| 早安式 | 2 | 0／2（0%） | 1／2（50%） | 0 | 0 | 1 |']) {
        assert.ok(text.includes(s), '報告裡要有：' + s);
    }
});

test('Zenodo 深蹲：命令列（存報告、參數不對、資料夾裡讀不到任何一下）', async () => {
    const dir = await folder({ '00_Standard/p01_Standard_01.csv': csv(squat(0)) });
    const out = join(dir, 'report.md');
    const log = console.log, error = console.error;
    const said = [];
    console.log = console.error = (...a) => said.push(a.join(' '));
    try {
        process.exitCode = 0;
        await main([dir, '--aspect', '4:3', '--out', out]);
        assert.equal(process.exitCode, 0);
        const text = await readFile(out, 'utf8');
        assert.match(text, /受測者 1 位、1 下/);
        assert.match(text, /畫面寬高比假設 4:3/);
        assert.match(text, /\| 標準 \| 做對 \| 1 \| 1 \| 1 \| 0 \| 0 \| 0 \| 1 \| — \| 1／1（100%） \|/);
        for (const args of [[], [dir, '--aspect', '16x9'], [dir, '--fps', '5'], [dir, '--fps', '30.5'], [dir, dir], [dir, '--out']]) {
            process.exitCode = 0;
            await main(args);
            assert.equal(process.exitCode, 1, JSON.stringify(args));
        }
        process.exitCode = 0;
        await main([join(dir, '00_Standard')]);
        assert.equal(process.exitCode, 1);
        assert.match(said.at(-1), /讀不到任何一下/);
    } finally {
        console.log = log;
        console.error = error;
        process.exitCode = 0;
        await rm(dir, { recursive: true, force: true });
    }
});
