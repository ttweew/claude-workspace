// 公開資料集 Mendeley 七種健身動作影片的工具（tools/mendeley.mjs，12/10）：只用火柴人和手寫的結果
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
    parseName, misfiled, repeated, analyzeFile, collect, sideModels, foundRows, viewRows, squatCountRows, standRows, withStand, pushupCountRows, repRows, reportLines, main,
    MAX_LENGTH_GAP_S, REF_MIN_FOUND
} from '../tools/mendeley.mjs';
import { SQUAT_CONFIG } from '../js/analysis/squat.js';
import { syntheticSet } from './synthetic-sets.mjs';

test('Mendeley：檔名照資料集的固定格式（代號、動作、做對做錯、手機、模型），別的都不認得', () => {
    assert.deepEqual(parseName('subject_007_squat_bad_side_B.json'), { subject: 's007', exercise: 'squat', quality: 'bad', camera: 'side', side: 'B' });
    assert.deepEqual(parseName('subject_024_push_up_good_diagonal_A.json'), { subject: 's024', exercise: 'push_up', quality: 'good', camera: 'diagonal', side: 'A' });
    for (const bad of ['subject_7_squat_bad_side_B.json', 'subject_007_lunge_bad_side_B.json', 'subject_007_squat_ok_side_B.json',
        'subject_007_squat_bad_top_B.json', 'subject_007_squat_bad_side_C.json', 'subject_007_squat_bad_side_B.json.txt', '../subject_007_squat_bad_side_B.json',
        'subject_007_squat_bad_side_run.json', 'constructor', '']) {
        assert.equal(parseName(bad), null, bad);
    }
});

// 12/23 比對影片檔的指紋：294 支裡有 9 對一模一樣（作者放錯檔案）。同一個人算兩次、做對和做錯是同一支，量出來的數字都不能信
test('Mendeley：資料集自己放錯的 13 支不用：別人的影片只留本人那一支；又標做對又標做錯的兩支都不用', () => {
    const why = name => misfiled(parseName('subject_' + name + '_A.json'));
    // 看衣服是誰的：留本人的
    for (const [copy, owner, id] of [['005_squat_good_side', '006_squat_good_side', 's006'], ['005_squat_bad_side', '006_squat_bad_side', 's006'],
        ['026_squat_bad_side', '015_squat_good_side', 's015'], ['013_push_up_good_side', '010_push_up_good_side', 's010'],
        ['014_push_up_bad_side', '020_push_up_bad_side', 's020']]) {
        assert.match(why(copy), new RegExp('和 ' + id + ' 的.*同一支'), copy);
        assert.equal(why(owner), '', owner + ' 是本人的，要留著');
    }
    // 同一個人的同一支，兩個標籤：不知道哪一個對
    for (const pair of ['023_squat_*_side', '003_squat_*_diagonal', '019_push_up_*_side', '023_push_up_*_front']) {
        for (const q of ['good', 'bad']) assert.match(why(pair.replace('*', q)), /做對.*做錯.*同一支/, pair + q);
    }
    // 只有這 13 支；同一個人的其他手機、模型 B 照規則
    let n = 0;
    for (let s = 1; s <= 26; s++) for (const ex of ['squat', 'push_up']) for (const q of ['good', 'bad']) for (const cam of ['front', 'side', 'diagonal']) {
        if (why([String(s).padStart(3, '0'), ex, q, cam].join('_'))) n++;
    }
    assert.equal(n, 13);
    assert.equal(why('005_squat_good_front'), '');
    assert.ok(misfiled(parseName('subject_005_squat_good_side_B.json')), '兩個模型看的是同一支影片，都不用');
    assert.equal(misfiled({ subject: 'constructor', exercise: 'squat', quality: 'good', camera: 'side' }), '');
    // 認動作的 AI 不看做得對不對：標籤矛盾的留一支，別人的影片一樣不用
    for (const [name, use] of [['023_squat_good_side', true], ['023_squat_bad_side', false], ['019_push_up_good_side', true], ['005_squat_good_side', false], ['006_squat_good_side', true]]) {
        assert.equal(repeated(parseName('subject_' + name + '_A.json')) === '', use, name);
    }
});

test('Mendeley：錄製檔用網站的算法算（和重播分析同一套）；深蹲另外看屁股的高度；不是那個動作、壞掉的、沒記畫面大小的不算', async () => {
    const squat = await analyzeFile(syntheticSet('P', 'squat', 'good').text, 'squat');
    assert.equal(squat.items.length, 10);
    assert.equal(squat.hip, 10);
    assert.equal(squat.view, 'side');
    assert.equal(squat.model, '');
    assert.ok(squat.found > 0.95, '火柴人一直看得到');
    const frames = JSON.parse(syntheticSet('P', 'squat', 'good').text).frames;
    assert.equal(squat.seconds, frames[frames.length - 1].t / 1000, '錄了幾秒：最後一格的時間');
    assert.ok(squat.seconds > 10);
    const push = await analyzeFile(syntheticSet('P', 'pushup', 'good').text, 'push_up');
    assert.equal(push.items.length, 10);
    assert.equal(push.hip, undefined, '伏地挺身不看屁股的高度');
    assert.equal((await analyzeFile(syntheticSet('P', 'pushup', 'good').text, 'squat')).why, '不是深蹲的錄製檔');
    assert.equal((await analyzeFile('not a recording', 'squat')).why, '不是網站的錄製檔');
    assert.equal((await analyzeFile(syntheticSet('P', 'squat', 'good').text, 'constructor')).why, '不認得的動作');
    const noSize = JSON.parse(syntheticSet('P', 'squat', 'good').text);
    delete noSize.meta.videoWidth;
    assert.equal((await analyzeFile(JSON.stringify(noSize), 'squat')).why, '檔案沒有記錄畫面大小');
});

test('Mendeley：資料夾裡每一段對到模型 A、B；_run.json 不看；檔名不對、壞掉的、動作不對的跳過、寫原因', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mendeley-'));
    const squat = syntheticSet('P', 'squat', 'good').text, push = syntheticSet('P', 'pushup', 'good').text;
    const files = {
        'subject_001_squat_good_side_A.json': squat, 'subject_001_squat_good_side_B.json': squat, 'subject_001_squat_good_front_A.json': squat,
        'subject_001_push_up_bad_side_A.json': push, 'subject_001_squat_good_side_run.json': '{"clip":"x"}',
        'notes.json': '{}', 'subject_002_squat_bad_side_A.json': push, 'readme.txt': 'x',
        'subject_005_squat_good_side_A.json': squat   // 資料集放錯的（和 s006 同一支）
    };
    try {
        for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
        const { videos, skipped } = await collect(dir);
        assert.equal(videos.length, 3);
        const side = videos.find(v => v.exercise === 'squat' && v.camera === 'side');
        assert.deepEqual(Object.keys(side.sides), ['A', 'B']);
        assert.equal(side.sides.B.items.length, 10);
        assert.deepEqual(Object.keys(videos.find(v => v.camera === 'front').sides), ['A']);
        const copy = { file: 'subject_005_squat_good_side_A.json', why: misfiled(parseName('subject_005_squat_good_side_A.json')) };
        assert.deepEqual(skipped, [{ file: 'notes.json', why: '檔名不對' }, { file: 'subject_002_squat_bad_side_A.json', why: '不是深蹲的錄製檔' }, copy]);
        assert.deepEqual(sideModels(videos), { A: '', B: '' });
        // 只算要的檔（站直的門檻試算只重算側面的深蹲）：不要的不算跳過；檔名不對的照樣寫
        const only = await collect(dir, info => info.exercise === 'squat' && info.camera === 'side');
        assert.deepEqual(only.videos.map(v => v.camera + v.exercise), ['sidesquat']);
        assert.deepEqual(only.skipped, [{ file: 'notes.json', why: '檔名不對' }, { file: 'subject_002_squat_bad_side_A.json', why: '不是深蹲的錄製檔' }, copy]);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

// 手寫的結果（網站算到的每一下）：不用跑算法，檢查報告怎麼數
const item = (errors = [], min = 80, depth = 'good') => ({ errors, min, depth, features: null });
const many = (n, ...a) => Array.from({ length: n }, () => item(...a));
const res = (items, { found = 1, view = 'side', hip, model, seconds = 30 } = {}) => ({ model, found, view, items, seconds, ...(hip !== undefined && { hip }) });
const video = (subject, exercise, quality, camera, A, B) => ({ subject, exercise, quality, camera, sides: { ...(A && { A }), ...(B && { B }) } });
const VIDEOS = [
    // s001 深蹲做對：正面兩個模型都 12 下；側面網站 A 數到 8 下（屁股 11）、B 10 下（屁股 12）；斜側面屁股 A 12、B 量不到
    video('s001', 'squat', 'good', 'front', res([], { view: 'front', hip: 12, model: 'lite' }), res([], { view: 'front', hip: 12, model: 'yolo-n' })),
    video('s001', 'squat', 'good', 'side', res(many(8), { hip: 11, model: 'lite' }), res(many(10, ['lean']), { found: 0.4, hip: 12, model: 'yolo-n' })),
    video('s001', 'squat', 'good', 'diagonal', res([], { view: 'front', hip: 12, model: 'lite' }), res([], { view: null, found: 0.2, hip: null, model: 'yolo-n' })),
    // s001 深蹲做錯：正面 A 10、B 13；側面網站 A 4 下（2 下報腳跟離地）、B 0 下（屁股 9 下）；側面只錄了 12 秒（正面 30 秒），不和正面比
    video('s001', 'squat', 'bad', 'front', res([], { view: 'front', hip: 10, model: 'lite' }), res([], { view: 'front', found: 0.45, hip: 13, model: 'yolo-n' })),
    video('s001', 'squat', 'bad', 'side', res([...many(2, ['heel'], 100, 'shallow'), ...many(2, [], 95, 'close')], { hip: 10, model: 'lite', seconds: 12.6 }),
        res([], { view: 'oblique', hip: 9, model: 'yolo-n', seconds: 12.6 })),
    // s002 伏地挺身：側面 A 10、B 9；正面都 0 下
    video('s002', 'push_up', 'good', 'side', res(many(10, [], 70), { model: 'lite' }), res(many(9, ['sag'], 72), { model: 'yolo-n' })),
    video('s002', 'push_up', 'good', 'front', res([], { view: 'front', model: 'lite' }), res([], { view: 'front', found: 0.3, model: 'yolo-n' }))
];

test('Mendeley：找到人、拍攝角度、深蹲兩個模型和三支手機比、伏地挺身、做對做錯報的錯、深度（手寫的結果）', () => {
    assert.deepEqual(sideModels(VIDEOS), { A: 'lite', B: 'yolo-n' });
    const found = foundRows(VIDEOS);
    assert.deepEqual(found.find(r => r.side === 'B' && r.exercise === 'squat' && r.camera === 'side'), { side: 'B', exercise: 'squat', camera: 'side', n: 2, median: 1, low: 1 });
    assert.equal(found.find(r => r.side === 'B' && r.exercise === 'squat' && r.camera === 'front').low, 1, '找到人 45% 也算不到一半');
    assert.deepEqual(found.find(r => r.side === 'B' && r.exercise === 'push_up' && r.camera === 'front'), { side: 'B', exercise: 'push_up', camera: 'front', n: 1, median: 0.3, low: 1 });
    const views = viewRows(VIDEOS);
    assert.deepEqual(views.find(r => r.side === 'B' && r.camera === 'side').count, { side: 2, oblique: 1, front: 0, none: 0 });
    assert.deepEqual(views.find(r => r.side === 'B' && r.camera === 'diagonal').count, { side: 0, oblique: 0, front: 0, none: 1 });

    const sq = squatCountRows(VIDEOS);
    assert.deepEqual(sq.agree.find(r => r.camera === 'front'), { camera: 'front', n: 2, same: 1, off1: 0, off2: 1, fewer: 0, more: 1 }, '正面：12／12 一樣、10／13 差 3');
    assert.equal(sq.agree.find(r => r.camera === 'diagonal'), undefined, 'B 量不到時不比');
    const siteA = sq.vsFront.find(r => r.side === 'A' && r.how.startsWith('側面：網站'));
    assert.deepEqual([siteA.n, siteA.same, siteA.off1, siteA.off2, siteA.fewer, siteA.more, siteA.median], [1, 0, 0, 1, 1, 0, -4],
        '側面網站 8 下 vs 正面 12 下：少 4 下（少的也算差 2 下以上）；做錯的側面和正面長度差 17.4 秒，不比');
    const hipB = sq.vsFront.find(r => r.side === 'B' && r.how === '側面：看屁股的高度');
    assert.deepEqual([hipB.n, hipB.same, hipB.fewer, hipB.median], [1, 1, 0, 0]);
    assert.deepEqual(sq.tooLong, { side: 1, diagonal: 0 });
    // 長度差剛好 3 秒還比；多一點就不比
    const gap = [video('s005', 'squat', 'good', 'front', res([], { view: 'front', hip: 8, model: 'lite' })),
        video('s005', 'squat', 'good', 'side', res(many(8), { model: 'lite', seconds: 33 })),
        video('s005', 'squat', 'good', 'diagonal', res([], { view: 'front', hip: 8, model: 'lite', seconds: 33.01 }))];
    const g = squatCountRows(gap);
    assert.deepEqual(g.tooLong, { side: 0, diagonal: 1 });
    assert.deepEqual(g.vsFront.map(r => [r.how, r.n, r.same]), [['正面：網站（正面也數）', 1, 0], ['側面：網站（膝蓋的角度）', 1, 1]],
        '正面：網站（12/14 起正面也數）和同一段的看屁股的高度比（這段網站一下都沒數到、看屁股的 8 下）；斜側面長度差太多不比');
    assert.equal(g.vsFront[0].median, -8);
    assert.equal(sq.vsFront.find(r => r.side === 'B' && r.how === '斜側面：看屁股的高度'), undefined, '斜側面 B 看屁股的高度量不到');
    // 斜側面：網站（12/14 起正面的格子看屁股的高度）照樣比：這段網站沒數到，正面看屁股的 12 下
    const siteB = sq.vsFront.find(r => r.side === 'B' && r.how === '斜側面：網站');
    assert.deepEqual([siteB.n, siteB.same, siteB.fewer, siteB.median], [1, 0, 1, -12]);

    const pu = pushupCountRows(VIDEOS);
    assert.deepEqual(pu.agree, { n: 1, same: 0, off1: 1, off2: 0, fewer: 0, more: 0 });
    assert.deepEqual(pu.cams.find(r => r.side === 'A' && r.camera === 'front'), { side: 'A', camera: 'front', n: 1, zero: 1, median: 0, total: 0, front: 0 });

    const reps = repRows(VIDEOS);
    const badA = reps.find(r => r.side === 'A' && r.exercise === 'squat' && r.quality === 'bad');
    assert.deepEqual([badA.videos, badA.counted, badA.videosFlagged, badA.n, badA.flagged, badA.errors.get('heel'), badA.median], [1, 1, 1, 4, 2, 2, 100]);
    assert.deepEqual(badA.depth, { good: 0, close: 2, shallow: 2 });
    // 一整組看（12/26）：腳跟離地連續兩下，網站會開口；一下都沒報的不會
    assert.deepEqual([badA.videosSpoken, reps.find(r => r.side === 'A' && r.exercise === 'squat' && r.quality === 'good').videosSpoken], [1, 0]);
    const badB = reps.find(r => r.side === 'B' && r.exercise === 'squat' && r.quality === 'bad');
    assert.deepEqual([badB.videos, badB.counted, badB.n], [1, 0, 0], '一下都沒數到');
    assert.equal(reps.find(r => r.side === 'B' && r.exercise === 'squat' && r.quality === 'good').flagged, 10);
});

test('Mendeley：同一段側面影片，網站數的減 B 看屁股的高度（B 找到人不夠的不當參考）；站直的門檻試算照同一個參考比', () => {
    // 側面：s001 做對的 B 找到人 40%（不當參考）；s001 做錯的參考是 B 屁股 9 下：網站 A 4 下、B 0 下
    const base = standRows(VIDEOS);
    assert.deepEqual(base.map(r => [r.up, r.side, r.quality, r.n, r.same, r.fewer, r.more, r.median, r.counted, r.ref]),
        [[150, 'A', 'bad', 1, 0, 1, 0, -5, 4, 9], [150, 'B', 'bad', 1, 0, 1, 0, -9, 0, 9]]);
    // 試算 160°：重算的側面 A 9 下、B 10 下（參考還是原本的 B 屁股 9 下）；重算時沒有的段不比
    const trial = [video('s001', 'squat', 'bad', 'side', res(many(9), { model: 'lite' }), res(many(10), { model: 'yolo-n' }))];
    const rows = standRows(VIDEOS, [{ up: 160, videos: trial }]);
    assert.deepEqual(rows.filter(r => r.up === 160).map(r => [r.side, r.quality, r.n, r.same, r.off1, r.median, r.counted, r.ref]),
        [['A', 'bad', 1, 1, 0, 0, 9, 9], ['B', 'bad', 1, 0, 1, 1, 10, 9]]);
    assert.deepEqual(standRows(VIDEOS, [{ up: 160, videos: [] }]).filter(r => r.up === 160), []);
    // 參考答案要 B 找到人至少 80%
    assert.equal(REF_MIN_FOUND, 0.8);
    const edge = [video('s009', 'squat', 'good', 'side', res(many(5), { model: 'lite' }), res(many(5), { found: 0.8, hip: 6, model: 'yolo-n' })),
        video('s010', 'squat', 'good', 'side', res(many(5), { model: 'lite' }), res(many(5), { found: 0.79, hip: 6, model: 'yolo-n' }))];
    assert.deepEqual(standRows(edge).map(r => [r.side, r.n, r.median]), [['A', 1, -1], ['B', 1, -1]]);
    const text = reportLines({ videos: VIDEOS, skipped: [], trials: [{ up: 160, videos: trial }] }).join('\n');
    for (const s of ['網站數的（膝蓋的角度）減 B YOLO26n 看屁股的高度（B 找到人 80% 以上、量得到的段）。網站現在膝蓋 150° 以上才算站直、這一下做完；160°（12/22 以前的門檻） 是試算。',
        '| 150°（網站） | A MediaPipe lite | 做錯 | 1 | 0／1（0%） | 0 | 1 | 0 | -5 | 4／9 |', '| 160° | B YOLO26n | 做錯 | 1 | 0／1（0%） | 1 | 0 | 0 | +1 | 10／9 |']) {
        assert.ok(text.includes(s), '報告裡要有：' + s);
    }
});

test('Mendeley：站直的門檻暫時換掉，算完（出錯也一樣）一定改回來；不合理的門檻不收', async () => {
    const before = SQUAT_CONFIG.up;
    assert.equal(await withStand(160, async () => SQUAT_CONFIG.up), 160);
    assert.equal(SQUAT_CONFIG.up, before);
    await assert.rejects(withStand(160, async () => { throw new Error('壞了'); }), /壞了/);
    assert.equal(SQUAT_CONFIG.up, before, '出錯也改回來');
    for (const bad of [SQUAT_CONFIG.down, 181, NaN, '160', null]) {
        await assert.rejects(withStand(bad, async () => 0), /站直的門檻要在/, String(bad));
    }
    assert.equal(SQUAT_CONFIG.up, before);
    // 用網站的算法重算：火柴人每一下都站直到 160° 以上，160° 也一樣 10 下
    const r = await withStand(160, () => analyzeFile(syntheticSet('P', 'squat', 'good').text, 'squat'));
    assert.equal(r.items.length, 10);
    assert.equal(MAX_LENGTH_GAP_S, 3);
});

test('Mendeley：報告的每一段（只寫資料集的代號）；YOLO 判斷不了腳跟離地要寫出來', () => {
    const text = reportLines({ videos: VIDEOS, skipped: [{ file: 'x', why: '檔名不對' }] }).join('\n');
    for (const s of ['2 人、7 段（深蹲 5 段、伏地挺身 2 段）；跳過 1 個（檔名不對）', 'A MediaPipe lite、B YOLO26n',
        '| B YOLO26n | 深蹲 | 側面 | 2 | 100% | 1 |', '| B YOLO26n | 斜側面 | 1 | 0 | 0 | 0 | 1 |', '| 正面 | 2 | 1／2（50%） | 0 | 1 |',
        '| A MediaPipe lite | 側面：網站（膝蓋的角度） | 1 | 0／1（0%） | 0 | 1 | 0 | -4 |', '長度差 3 秒以上的不比（側面 1 組、斜側面 0 組）', '側面的同一段，兩個模型數到的：1 段裡一樣 0 段、差 1 下 1 段、差 2 下以上 0 段。',
        '| A MediaPipe lite | 深蹲 | 做錯 | 1 | 1 | 1／1（100%） | 1／1（100%） | 4 | 2／4（50%） | 腳跟離地 2 |', 'B YOLO26n 沒有腳跟、腳尖的點，深蹲判斷不了「腳跟離地」。',
        '| A MediaPipe lite | 深蹲 | 做錯 | 0 | 2 | 2 | 100° | 大腿離水平 5° 以內 |', '| s001 | 深蹲 | 做對 | 斜側面 | 30 | 100% | 正面 | 0 | 12 | 20% | 看不出來 | 0 | 量不到 |', '| s001 | 深蹲 | 做錯 | 側面 | 12 | ',
        '| s002 | 伏地挺身 | 做對 | 側面 | 30 | 100% | 側面 | 10 | — | 100% | 側面 | 9（塌腰 9） | — |']) {
        assert.ok(text.includes(s), '報告裡要有：' + s);
    }
    // 每一段照人、動作、做對做錯、手機（正面、側面、斜側面）排
    const order = text.split('\n').filter(l => l.startsWith('| s001 | 深蹲 | 做對')).map(l => l.split(' | ')[3]);
    assert.deepEqual(order, ['正面', '側面', '斜側面']);
});

test('Mendeley：命令列（存報告、參數不對、讀不到任何一段）', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mendeley-cli-'));
    const log = console.log, error = console.error;
    console.log = console.error = () => {};
    try {
        await writeFile(join(dir, 'subject_003_squat_good_side_A.json'), syntheticSet('P', 'squat', 'good').text);
        await writeFile(join(dir, 'subject_003_squat_good_side_B.json'), syntheticSet('P', 'squat', 'good').text);
        const out = join(dir, 'report.md');
        process.exitCode = 0;
        await main([dir, '--out', out]);
        assert.equal(process.exitCode, 0);
        const report = await readFile(out, 'utf8');
        assert.match(report, /1 人、1 段（深蹲 1 段、伏地挺身 0 段）/);
        assert.match(report, /160°（12\/22 以前的門檻） 是試算/, '命令列會跑站直的門檻試算');
        for (const args of [[], [dir, dir], [dir, '--out']]) {
            process.exitCode = 0;
            await main(args);
            assert.equal(process.exitCode, 1, JSON.stringify(args));
        }
        const empty = await mkdtemp(join(tmpdir(), 'mendeley-empty-'));
        process.exitCode = 0;
        await main([empty]);
        assert.equal(process.exitCode, 1, '資料夾是空的');
        await rm(empty, { recursive: true, force: true });
    } finally {
        console.log = log;
        console.error = error;
        process.exitCode = 0;
        await rm(dir, { recursive: true, force: true });
    }
});
