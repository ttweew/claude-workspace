// ALEX-GYM-1 的工具（12/9，tools/alexgym.mjs、tools/xlsx.mjs）：只用示範動畫的火柴人和自己做的 Excel 檔，不用 ALEX-GYM-1 的真資料
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readXlsx } from '../tools/xlsx.mjs';
import {
    EXERCISES, FPS, HEEL_LIMIT, HEEL_TRIALS, parsePose, toRecording, columnOf, analyzeExercise, countDist, checkRows, setRows, heelTrials,
    depthRows, aiRows, reportLines, main
} from '../tools/alexgym.mjs';
import { spokenErrors } from '../tools/spoken.mjs';
import { demoLandmarks } from './helpers.mjs';
import { P } from '../js/skeleton/landmarks.js';

// 最小的 zip：每個檔案 deflate 壓縮（store 裡的不壓縮）；CRC 寫 0（讀的程式不檢查）
function zip(files, store = []) {
    const parts = [], dir = [];
    let offset = 0;
    for (const [name, text] of Object.entries(files)) {
        const data = Buffer.from(text, 'utf8'), stored = store.includes(name);
        const packed = stored ? data : deflateRawSync(data), nameBuf = Buffer.from(name);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(stored ? 0 : 8, 8);
        local.writeUInt32LE(packed.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(nameBuf.length, 26);
        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(stored ? 0 : 8, 10);
        central.writeUInt32LE(packed.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(nameBuf.length, 28);
        central.writeUInt32LE(offset, 42);
        parts.push(local, nameBuf, packed);
        dir.push(central, nameBuf);
        offset += 30 + nameBuf.length + packed.length;
    }
    const d = Buffer.concat(dir), end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(dir.length / 2, 8);
    end.writeUInt16LE(dir.length / 2, 10);
    end.writeUInt32LE(d.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...parts, d, end]);
}

// 一張表 → .xlsx：文字放共用字串，數字直接寫
const colName = i => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
function xlsx(rows) {
    const shared = [];
    const body = rows.map((row, r) => '<row r="' + (r + 1) + '">' + row.map((v, c) => {
        const ref = colName(c) + (r + 1);
        if (typeof v === 'number') return '<c r="' + ref + '"><v>' + v + '</v></c>';
        shared.push(v);
        return '<c r="' + ref + '" t="s"><v>' + (shared.length - 1) + '</v></c>';
    }).join('') + '</row>').join('');
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return zip({
        'xl/sharedStrings.xml': '<sst>' + shared.map(s => '<si><t>' + esc(s) + '</t></si>').join('') + '</sst>',
        'xl/worksheets/sheet1.xml': '<worksheet><sheetData>' + body + '</sheetData></worksheet>'
    });
}

test('Excel：共用字串（分段的文字接起來）、行內字串、數字、跳過的格子補空白、AA 欄、XML 的跳脫字', () => {
    const sheet = '<worksheet><sheetData>'
        + '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c><c r="AA1"><v>2.5</v></c></row>'
        + '<row r="2"><c r="A2" t="inlineStr"><is><t>行內 &lt;3</t></is></c><c r="B2"/><c r="C2"><v>7</v></c></row>'
        + '<row r="3"/></sheetData></worksheet>';
    const strings = '<sst><si><t>Whole Feet &amp; Floor</t></si><si><r><t>粗</t></r><r><t xml:space="preserve">體 &#x4E2D;</t></r></si></sst>';
    const rows = readXlsx(zip({ 'xl/sharedStrings.xml': strings, 'xl/worksheets/sheet1.xml': sheet }, ['xl/worksheets/sheet1.xml']));
    assert.equal(rows.length, 3);
    assert.deepEqual(rows[0].slice(0, 3), ['Whole Feet & Floor', '', '粗體 中']);
    assert.equal(rows[0].length, 27);
    assert.equal(rows[0][26], '2.5');
    assert.deepEqual(rows[1], ['行內 <3', '', '7']);
    assert.deepEqual(rows[2], []);
    assert.deepEqual(readXlsx(xlsx([['a', 1], ['b', 2]])), [['a', '1'], ['b', '2']]);
});

test('Excel：被改過的檔案整份不讀（不是 zip、沒有工作表、文字編號不對、格子位置不對、宣稱的大小騙人）', () => {
    const sheet = r => '<worksheet><sheetData><row r="1">' + r + '</row></sheetData></worksheet>';
    assert.throws(() => readXlsx('not a buffer'), /不是檔案內容/);
    assert.throws(() => readXlsx(Buffer.from('hello world, this is not a zip file at all')), /不是 zip 檔/);
    assert.throws(() => readXlsx(zip({ 'xl/other.xml': '<x/>' })), /沒有工作表/);
    assert.throws(() => readXlsx(zip({ 'xl/worksheets/sheet1.xml': sheet('<c r="A1" t="s"><v>3</v></c>') })), /文字的編號不對/);
    assert.throws(() => readXlsx(zip({ 'xl/worksheets/sheet1.xml': sheet('<c r="constructor"><v>1</v></c>') })), /格子的位置不對/);
    assert.throws(() => readXlsx(zip({ 'xl/worksheets/sheet1.xml': sheet('<c r="ZZZ1"><v>1</v></c>') })), /欄太多/);
    // 目錄寫解開後 10 個字，其實解開後很大（壓縮炸彈）：不解開
    const bomb = zip({ 'xl/worksheets/sheet1.xml': sheet('<c r="A1"><v>' + '1'.repeat(100000) + '</v></c>') });
    const central = bomb.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    bomb.writeUInt32LE(10, central + 24);
    assert.throws(() => readXlsx(bomb));
});

// 一格（33 點的 [x, y, z]）：示範動畫的深蹲，lift：腳跟往上移多少（小腿長的比例）
const W = 640, H = 480;
function frame(workout, depth, lift = 0) {
    const l = demoLandmarks(workout, depth);
    if (lift) {
        for (const s of ['LEFT', 'RIGHT']) {
            const k = l[P[s + '_KNEE']], a = l[P[s + '_ANKLE']];
            const shank = Math.hypot((k.x - a.x) * W, (k.y - a.y) * H) / H;
            l[P[s + '_HEEL']] = { ...l[P[s + '_HEEL']], y: l[P[s + '_HEEL']].y - lift * shank };
        }
    }
    return l.map(p => [p.x, p.y, p.z]);
}
// 作者的樣子：16 格，最後常常還沒站直（停在 0.6）
const DEPTHS = [0, 0, 0.1, 0.3, 0.5, 0.7, 0.85, 1, 1, 0.9, 0.8, 0.7, 0.65, 0.6, 0.6, 0.6];
const sample = (workout, lift = 0) => DEPTHS.map(d => frame(workout, d, d > 0.5 ? lift : 0));
const ZERO = Array.from({ length: 33 }, () => [0, 0, 0]);

test('ALEX-GYM-1 骨架檔：每一下 16 格、每格 33 點 [x, y, z]；全部是 0 的格子是沒偵測到人；格式不對的那一下不算但保留位置', () => {
    const good = sample('squat');
    const r = parsePose(JSON.stringify([good, [ZERO, ...good.slice(1)], [[...good[0].slice(0, 32)], ...good.slice(1)], 'x', [good[0], good[1].map(() => [1e9, 0, 0])]]));
    assert.equal(r.samples.length, 5);
    assert.equal(r.bad, 3);
    assert.equal(r.samples[0].length, 16);
    assert.equal(r.samples[1][0], null, '全部是 0：沒偵測到人');
    assert.deepEqual(r.samples.slice(2), [null, null, null]);
    for (const bad of ['', '{}', '[]', '{"constructor":1}', '[1,2', JSON.stringify([[good[0].map(p => [String(p[0]), p[1], p[2]]), good[1]]])]) {
        const out = parsePose(bad);
        assert.ok(out.why || out.bad === 1, bad.slice(0, 20));
    }
});

test('ALEX-GYM-1：16 格補成每秒 30 格（前面站直 2.5 秒、取樣格之間用直線補、最後 0.6 秒回到站直再停 1.5 秒）', () => {
    const s = sample('squat');
    const rec = toRecording(s, { workout: 'squat', seconds: 3, width: W, height: H });
    // 前 75 格 + 15 段 × 6 格（每段 0.2 秒）+ 18 + 45
    assert.equal(rec.frames.length, 75 + 15 * 6 + 18 + 45);
    assert.deepEqual(rec.meta, { workout: 'squat', videoWidth: W, videoHeight: H });
    assert.equal(rec.frames[1].t - rec.frames[0].t, 33);
    assert.equal(rec.frames.at(-1).t, Math.round((rec.frames.length - 1) * 1000 / FPS));
    assert.deepEqual(rec.frames[0].raw[0], { x: s[0][0][0], y: s[0][0][1], z: s[0][0][2], visibility: 1 });
    // 取樣的第 8 格（最深）原封不動在第 75 + 7 × 6 格；兩格中間是一半一半
    assert.equal(rec.frames[75 + 7 * 6].raw[P.LEFT_KNEE].x, s[7][P.LEFT_KNEE][0]);
    const mid = rec.frames[75 + 3].raw[P.LEFT_KNEE].y;
    assert.ok(Math.abs(mid - (s[0][P.LEFT_KNEE][1] + s[1][P.LEFT_KNEE][1]) / 2) < 1e-9);
    // 最後一格回到第一格（站直）
    assert.deepEqual(rec.frames.at(-1).raw, rec.frames[0].raw);
    // 中間連續 4 格沒偵測到人：那一段當作沒看到人；只有 1 格看得到人：不做
    const gap = s.map((f, i) => (i >= 4 && i < 8 ? null : f));
    const g = toRecording(gap, { workout: 'squat', seconds: 3, width: W, height: H });
    assert.ok(g.frames.slice(75 + 3 * 6 + 1, 75 + 8 * 6).every(f => f.raw === null));
    assert.equal(toRecording(s.map((f, i) => (i ? null : f)), { workout: 'squat', seconds: 3 }), null);
});

// 評分表（照作者的欄名）＋骨架檔放進暫時的資料夾
const SQUAT_HEAD = ['Num Video Frontal', 'Num Video Lateral', 'NumIdx', 'Action', 'Feet Out 30 F', 'Score: Frontal( - / 1)', 'Whole Feet Flat On the Floor (1) L',
    'Bend Hips and Knees Simultaniously (1) L', 'Hips backwards (1) L', 'Lower back neural (1) L', 'Hips are lower than knees level (1 point) L', 'Score: Lateral ( - / 5)',
    'Total Score - /6', 'class', 'rating'];
const squatRow = (lat, idx, flat, low) => [lat - 1, lat, idx, 'Squat', 0, 0, flat, 1, 1, 1, low, 3, 3, 1, 3];
const LUNGE_HEAD = ['Num Video Frontal', 'Num Video Lateral', 'NumIdx', 'Action', 'class', 'rating', 'Heels shoulder width apart (0.5 point) F',
    'Head looking forward (0.5 point)F', 'Bend knees slowly 90° (0.5 point) L', 'Swinging arms (0.5 point) F',
    'Front foot is parallel with the back foot, not on one line with the back foot (0.5 point) F', 'Straight back (0.5 point) L', 'Back knee is just above the floor (0.5 point) L'];
const lungeRow = (lat, idx, straight, low) => [lat - 1, lat, idx, 'lunges', 2, 6, 0.5, 0.5, 0.5, 0.5, 0.5, straight, low];

async function folder({ squat, squatRows, lunge, lungeRows }) {
    const dir = await mkdtemp(join(tmpdir(), 'alexgym-'));
    if (squat) await writeFile(join(dir, 'lat_pose_squat.json'), JSON.stringify(squat));
    if (squatRows) await writeFile(join(dir, 'squat.xlsx'), xlsx([SQUAT_HEAD, ...squatRows]));
    if (lunge) await writeFile(join(dir, 'lat_pose_lunges.json'), JSON.stringify(lunge));
    if (lungeRows) await writeFile(join(dir, 'lunges.xlsx'), xlsx([LUNGE_HEAD, ...lungeRows]));
    return dir;
}

test('ALEX-GYM-1：有網站自己重算的骨架（own_pose_squat.json）就用它，看不清楚的點照它的可信度略過；--author 用作者的', async () => {
    // 作者的骨架：腳跟往上移 30%；網站重算的：腳跟沒動，第 2 格沒偵測到人，腳跟的點有時看不清楚
    const seen = (l, v = 1) => l.map(p => [...p, v]);
    const own = sample('squat').map((f, i) => (i === 1 ? null : seen(f)));
    const dir = await folder({ squat: [sample('squat', 0.3)], squatRows: [squatRow(2, 0, 1, 1)] });
    try {
        const errors = async options => (await analyzeExercise(dir, EXERCISES[0], { width: W, height: H, ...options })).results.map(r => r.items.map(x => x.errors));
        assert.deepEqual(await errors(), [[['heel']]], '還沒有重算的：用作者的');
        await writeFile(join(dir, 'own_pose_squat.json'), JSON.stringify([own]));
        assert.deepEqual(await errors(), [[[]]]);
        assert.deepEqual(await errors({ author: true }), [[['heel']]]);
        const mine = await analyzeExercise(dir, EXERCISES[0], { width: W, height: H });
        assert.equal(mine.own, true);
        assert.match(reportLines([mine], { seconds: { squat: 2 } }).join('\n'), /骨架：網站的 MediaPipe 從影格重算的。/);
        // 重算的腳跟往上移、但是看不清楚（可信度 0.2）：網站不會看
        const lifted = sample('squat', 0.3).map(f => seen(f)), blurry = lifted.map(f => f.map((p, i) => (i === P.LEFT_HEEL || i === P.RIGHT_HEEL ? [...p.slice(0, 3), 0.2] : p)));
        await writeFile(join(dir, 'own_pose_squat.json'), JSON.stringify([lifted]));
        assert.deepEqual(await errors(), [[['heel']]]);
        await writeFile(join(dir, 'own_pose_squat.json'), JSON.stringify([blurry]));
        assert.deepEqual(await errors(), [[[]]]);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test('ALEX-GYM-1：每一下丟進網站的算法，評分表對到每一下（腳掌貼地 ↔ 腳跟離地、屁股低於膝蓋 ↔ 深度）', async () => {
    const dir = await folder({
        squat: [sample('squat'), sample('squat', 0.3), sample('squat'), [ZERO, ZERO, ...sample('squat').slice(2)].map((f, i) => (i > 2 ? ZERO : f))],
        squatRows: [squatRow(2, 0, 1, 1), squatRow(2, 1, 0, 0), squatRow(4, 0, 'x', 0), squatRow(4, 1, 1, 0)]
    });
    try {
        const s = await analyzeExercise(dir, EXERCISES[0], { width: W, height: H });
        assert.equal(s.results.length, 3);
        assert.deepEqual(s.skipped, [{ index: 3, why: '看得到人的格子不到 2 格' }]);
        assert.equal(s.videos, 2);
        assert.deepEqual(s.results.map(r => [r.video, r.labels.heel, r.depth, r.items.length]), [['2', 'ok', true, 1], ['2', 'bad', false, 1], ['4', null, false, 1]]);
        assert.deepEqual(s.results.map(r => r.items[0].errors), [[], ['heel'], []], '只有腳跟往上移 30% 的那一下報腳跟離地');
        assert.deepEqual(checkRows(s), [{ rule: 'heel', name: '腳掌整個貼地', bad: 1, caught: 1, ok: 1, false: 0 }]);
        assert.deepEqual(countDist(s.results), { 0: 0, 1: 3, 2: 0, '3+': 0 });
        // 評分表的列數和骨架不一樣、缺欄：整個動作不算
        await writeFile(join(dir, 'squat.xlsx'), xlsx([SQUAT_HEAD, squatRow(2, 0, 1, 1)]));
        assert.match((await analyzeExercise(dir, EXERCISES[0])).why, /評分表 1 列、骨架 4 下，對不起來/);
        await writeFile(join(dir, 'squat.xlsx'), xlsx([SQUAT_HEAD.slice(0, 6), ...[0, 1, 2, 3].map(i => squatRow(2, i, 1, 1).slice(0, 6))]));
        assert.match((await analyzeExercise(dir, EXERCISES[0])).why, /缺少要比的欄/);
        await writeFile(join(dir, 'squat.xlsx'), 'not a zip');
        assert.match((await analyzeExercise(dir, EXERCISES[0])).why, /squat.xlsx 讀不到/);
        assert.match((await analyzeExercise(dir, EXERCISES[1])).why, /沒有 lat_pose_lunges.json/);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
    assert.equal(columnOf(['a', ' Straight back (0.5 point) L'], 'Straight back'), 1);
    assert.equal(columnOf(['a', null], 'b'), -1);
});

// 手寫的結果（網站算到的每一下）：不用跑算法，檢查報告怎麼數
const it = (errors = [], min = 80, depth = 'good', heel = 0) => ({ errors, min, depth, features: { heel } });
const res = (labels, deep, items, video = '2') => ({ index: 0, video, labels, depth: deep, items });

test('ALEX-GYM-1：報告的每一段（規則對評分、腳跟門檻試算、深度、AI、只寫我們算的數字）', () => {
    const squat = {
        ex: EXERCISES[0], skipped: [{ index: 9, why: '骨架的格式不對' }], videos: 2, results: [
            res({ heel: 'bad' }, true, [it(['heel'], 55, 'good', 31)]),
            res({ heel: 'bad' }, false, [it([], 95, 'close', 11)]),
            res({ heel: 'ok' }, false, [it(['heel'], 85, 'good', 22)], '4'),
            res({ heel: 'ok' }, false, [it([], 65, 'good', 3)], '4'),
            // 規則報了、特徵四捨五入剛好是 12.0：現在的門檻要照規則算（和第 2 段一樣）
            res({ heel: 'ok' }, false, [it(['heel'], 80, 'good', 12)], '4'),
            res({ heel: 'ok' }, true, [], '4'),
            res({ heel: null }, true, [it([], 72)])
        ]
    };
    assert.deepEqual(checkRows(squat), [{ rule: 'heel', name: '腳掌整個貼地', bad: 2, caught: 1, ok: 3, false: 2 }]);
    assert.ok(HEEL_TRIALS.includes(HEEL_LIMIT));
    assert.equal(HEEL_LIMIT, 12);
    const heel = heelTrials(squat);
    assert.deepEqual(heel.find(t => t.limit === 12), { limit: 12, bad: 2, caught: 1, ok: 3, false: 2 }, '現在的門檻和規則一樣');
    assert.deepEqual(heel.find(t => t.limit === 20), { limit: 20, bad: 2, caught: 1, ok: 3, false: 1 });
    // 一整段影片看（12/26）：影片 2 兩下都沒做到，只有一下報 → 不會開口、有記到；影片 4 每一下都做到，報的兩下中間隔著一下 → 不會講錯
    assert.deepEqual(setRows(squat), [{ rule: 'heel', name: '腳掌整個貼地', videos: 2, bad: { n: 1, spoken: 0, once: 1 }, ok: { n: 1, spoken: 0, once: 1 } }]);
    const depth = depthRows(squat);
    assert.deepEqual([depth[0].n, depth[0].median, depth[0].good], [2, 72, 2], '有數到的才算：屁股低於膝蓋 55°、72°');
    assert.deepEqual([depth[1].n, depth[1].p25, depth[1].median, depth[1].p75, depth[1].good], [4, 80, 85, 95, 3]);
    const ai = aiRows(squat);
    assert.deepEqual(ai.map(r => [r.label, r.n]), [['bad', 2], ['ok', 3]]);

    const text = reportLines([squat], { seconds: { squat: 2, lunge: 4 } }).join('\n');
    for (const s of ['深蹲：7 下（2 段側面影片），跳過 1 下（骨架的格式不對）；每一下作者取樣 16 格，照 2 秒一下補成每秒 30 格。',
        '| 深蹲 | 7 下 | 1 | 6 | 0 | 0 |', '| 深蹲 | 腳掌整個貼地 | 腳跟離地 | 1／2（50%） | 2／3（66.7%） |', '| 12%（現在） | 1／2（50%） | 2／3（66.7%） |',
        '| 深蹲 | 腳掌整個貼地 | 2 段 | 0／1（0%） | 1／1（100%） | 0／1（0%） | 1／1（100%） |',
        '| 20% | 1／2（50%） | 1／3（33.3%） |', '| 深蹲 | 屁股低於膝蓋：有 | 2 下 | 55°／72°／72° | 2／2（100%） |', '到位：深蹲看大腿離水平 5° 以內']) {
        assert.ok(text.includes(s), '報告裡要有：' + s);
    }
});

// 12/26：做的人聽到的是一整組。和網站用同一段程式（js/ui/speech-plan.js 的 ErrorStreak）
test('一整組看網站會不會開口：同一種錯連續兩下才講；偶爾一下、兩種錯輪流、中間隔一下都不講；一半以上沒做到的影片才算做錯的', () => {
    const said = (...reps) => [...spokenErrors(reps.map(errors => ({ errors })))].sort();
    assert.deepEqual(said(['heel'], ['heel']), ['heel']);
    assert.deepEqual(said(['heel'], [], ['heel'], [], ['heel']), []);
    assert.deepEqual(said(['heel'], ['lean'], ['heel'], ['lean']), [], '兩種輪流，沒有一種連續兩下');
    assert.deepEqual(said(['heel', 'lean'], ['heel', 'lean']), ['heel', 'lean']);
    assert.deepEqual([...spokenErrors([{ errors: ['heel'] }, { front: true }, { errors: ['heel'] }])], [], '只數次數的那一下沒有錯誤代號，連續重新算');
    assert.deepEqual([...spokenErrors([])], []);
    const reps = (id, label, ...errors) => errors.map(e => res({ heel: label }, false, [it(e)], id));
    const set = { ex: EXERCISES[0], skipped: [], videos: 4, results: [
        ...reps('5', 'bad', ['heel'], ['heel'], []),                       // 連續兩下：開口
        ...reps('6', 'ok', [], ['heel'], ['heel']),                        // 都做到、連續兩下看錯：講錯
        ...reps('7', 'bad', ['heel']), ...reps('7', 'ok', ['heel'], []),   // 三下裡只有一下沒做到：不到一半，兩邊都不算
        ...reps('8', 'ok', [], [], [])
    ] };
    assert.deepEqual(setRows(set), [{ rule: 'heel', name: '腳掌整個貼地', videos: 4, bad: { n: 1, spoken: 1, once: 1 }, ok: { n: 2, spoken: 1, once: 1 } }]);
});

test('ALEX-GYM-1：命令列（存報告、參數不對、資料夾裡沒有檔案）', async () => {
    const dir = await folder({ squat: [sample('squat')], squatRows: [squatRow(2, 0, 1, 1)] });
    const out = join(dir, 'report.md');
    const log = console.log, error = console.error;
    const said = [];
    console.log = console.error = (...a) => said.push(a.join(' '));
    try {
        process.exitCode = 0;
        await main([dir, '--squat-seconds', '1.5', '--out', out]);
        assert.equal(process.exitCode, 0);
        const text = await readFile(out, 'utf8');
        assert.match(text, /深蹲：1 下（1 段側面影片）；每一下作者取樣 16 格，照 1.5 秒一下補成每秒 30 格/);
        assert.ok(said.some(s => /弓箭步：沒有 lat_pose_lunges.json/.test(s)), '弓箭步的檔案沒有：說原因、深蹲照算');
        for (const args of [[], [dir, dir], [dir, '--out'], [dir, '--squat-seconds', '0'], [dir, '--lunge-seconds', 'x'], [dir, '--squat-seconds', '31']]) {
            process.exitCode = 0;
            await main(args);
            assert.equal(process.exitCode, 1, JSON.stringify(args));
        }
        process.exitCode = 0;
        await main([join(dir, 'nope')]);
        assert.equal(process.exitCode, 1);
    } finally {
        console.log = log;
        console.error = error;
        process.exitCode = 0;
        await rm(dir, { recursive: true, force: true });
    }
});
