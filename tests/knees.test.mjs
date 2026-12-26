// 正對手機的深蹲：膝蓋有沒有往內夾（12/24，js/analysis/form.js 的 cave、front-count.js 的 facing；怎麼訂的：docs/knees.md）
// 用模擬的人（tests/person.mjs）照真的用法走一遍：在手機旁邊按開始 → 走到定位 → 做 5 下 → 走回來
import test from 'node:test';
import assert from 'node:assert/strict';
import { session, film, PHONES } from './person.mjs';
import { parseRecording, analyzeRecording } from '../js/data/replay-core.js';
import { kneesIn, canSee, sideRules, FormChecker, whyText, errorRule, CAVE } from '../js/analysis/form.js';
import { FrontCounter, HIP_RULES, FACING, frontText, hasKnees, KNEE_INFO } from '../js/analysis/front-count.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { summarize, describe, validSession, kneesCount } from '../js/analysis/session.js';
import { marksOf, savedMarks, legend, tiles } from '../js/analysis/score-card.js';
import { coachFacts, fixedAdvice, topFix } from '../js/analysis/coach.js';
import { coachPrompt } from '../js/cloud/ai-coach.js';
import { reportReply } from '../js/analysis/voice-reply.js';
import { suggestStep } from '../js/analysis/plan.js';
import { barKind, kneesHeight, KNEE_BAR } from '../js/analysis/rep-series.js';
import { cardPlan } from '../js/analysis/share-card.js';
import { SetWatch } from '../js/analysis/empty-set.js';
import { setNote } from '../js/analysis/set-check.js';
import { setResult, summarizeReport, ruleTables, countedText, verdictText } from '../js/data/test-report.js';
import { conditionOf, testInfo, testMeta } from '../js/data/test-mode.js';
import { errorCounts } from '../js/analysis/model-compare.js';
import { userFront, standardFront } from '../js/ui/front-figure.js';
import { repText } from '../js/ui/rep-pick.js';
import { errorShort } from '../js/analysis/form.js';
import { P } from '../js/skeleton/landmarks.js';
import { frontView, ec3dRows, tally, reportLines, main, SHOTS, FRONT } from '../tools/knees.mjs';
import { BODY25 as B } from '../tools/ec3d-convert.mjs';
import { squat as stick } from './ec3d-fixtures.mjs';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const analyze = async options => {
    const { phone = PHONES.桌上, ...rest } = options;
    return (await analyzeRecording(parseRecording(JSON.stringify(film(session('squat', rest), phone, { workout: 'squat' }))), 480, 640, { workout: 'squat' })).reps;
};
const cave = r => r.errors.includes('cave');

test('正對手機、偏 30° 以內：手機放哪裡、站 2～4 公尺，故意內夾的每一下都抓到，正常的一下都沒有報', async () => {
    for (const phone of Object.values(PHONES)) for (const [d, yaw] of [[2, 90], [3, 60], [4, 90]]) {
        const good = await analyze({ phone, d, yaw }), bad = await analyze({ phone, d, yaw, mistake: 'cave' }), where = JSON.stringify({ phone, d, yaw });
        assert.deepEqual([good.length, bad.length], [5, 5], where);
        assert.ok(good.every(r => r.front && !r.errors.length && r.knees >= 100), where + good.map(r => r.knees));
        // 記下的數字和規則是同一件事：報內夾的一定比門檻窄
        assert.ok(bad.every(r => cave(r) && r.knees < 100 - CAVE * 100 && r.peaks.cave > CAVE * 100), where + bad.map(r => r.knees));
    }
});

test('斜 45° 看不準膝蓋：不判斷，也不說「沒有內夾」；側面照舊看側面的錯，不看膝蓋', async () => {
    for (const mistake of [null, 'cave']) {
        const slant = await analyze({ yaw: 45, d: 3, mistake });
        assert.deepEqual(slant.map(r => [r.front, r.knees, r.errors.length, frontText(r)]), Array(5).fill([true, undefined, 0, '只數次數']), String(mistake));
        const side = await analyze({ yaw: 0, d: 3, mistake });
        assert.ok(side.length === 5 && side.every(r => !r.front && r.knees === undefined && !cave(r)), String(mistake));
    }
});

test('兩膝比兩腳窄多少：照肩膀的方向算，交叉的更窄；腳併在一起、看不清楚、不是正面都不算', () => {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
    const pose = (sh, kn, an, view = 'front', flip = 1) => {
        const landmarks = lm.map(p => ({ ...p }));
        for (const [k, w] of [['SHOULDER', sh], ['KNEE', kn], ['ANKLE', an]]) for (const [s, d] of [['LEFT_', 1], ['RIGHT_', -1]]) landmarks[P[s + k]].x = 0.5 + flip * d * w / 2;
        return { landmarks, width: 480, height: 640, view: { view } };
    };
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ≠ ' + b);
    near(kneesIn(pose(0.2, 0.2, 0.2)), 0);
    near(kneesIn(pose(0.2, 0.14, 0.2)), 0.3);
    near(kneesIn(pose(0.2, 0.3, 0.2)), -0.5);
    near(kneesIn(pose(0.2, -0.04, 0.2)), 1.2);                    // 膝蓋交叉
    near(kneesIn(pose(0.2, 0.14, 0.2, 'front', -1)), 0.3);        // 背對鏡頭、鏡像：一樣
    assert.equal(kneesIn(pose(0.2, 0.01, 0.03)), null, '兩腳併著');
    for (const view of ['side', 'oblique']) assert.equal(kneesIn(pose(0.2, 0.1, 0.2, view)), null, view);
    const hidden = pose(0.2, 0.1, 0.2);
    hidden.landmarks[P.LEFT_KNEE].visibility = 0.1;
    assert.equal(kneesIn(hidden), null, '膝蓋看不清楚');
});

test('有沒有正對手機：蹲下去時的肩膀寬和站直時的腿長比，和人站多遠、畫面多寬沒有關係', () => {
    const c = new FrontCounter(HIP_RULES.squat);
    assert.equal(c.facing(0.75), false, '還沒看到人');
    c.leg = 0.4;
    c.track = [{ wide: 0.4 * FACING / 0.75 + 0.001 }];
    assert.equal(c.facing(0.75), true);
    c.track = [{ wide: 0.4 * FACING / 0.75 - 0.001 }];
    assert.equal(c.facing(0.75), false);
});

test('紅字：屁股下去的時候才看，持續 0.4 秒才說；沒有正對手機、站著時不說；標紅兩條腿', () => {
    const f = new FormChecker('squat');
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
    for (const [k, w, y] of [['SHOULDER', 0.2, 0.3], ['HIP', 0.12, 0.6], ['KNEE', 0.1, 0.7], ['ANKLE', 0.2, 0.9]]) for (const [s, d] of [['LEFT_', 1], ['RIGHT_', -1]]) Object.assign(lm[P[s + k]], { x: 0.5 + d * w / 2, y });
    const pose = { landmarks: lm, raw: lm, angles: {}, width: 480, height: 640, view: { view: 'front', facing: 0 }, near: 'LEFT', derived: {} };
    const at = (t, low) => f.update(pose, t, Infinity, low).errors.map(e => e.id);
    for (let t = 0; t < 1000; t += 33) assert.deepEqual(at(t, false), [], '站著 ' + t);
    let first = null;
    for (let t = 1000; t < 2000; t += 33) if (at(t, true).includes('cave')) first ??= t;
    assert.ok(first >= 1400 && first < 1470, '蹲下去 ' + first);
    const red = f.update(pose, 2000, Infinity, true).red;
    assert.ok(red && (red.size ?? red.length) > 0, '兩條腿標紅');
    const rule = errorRule('squat', 'cave');
    assert.equal(whyText(rule, 32), '兩膝比兩腳窄 32%，超過 25% 算膝蓋內夾');
});

// ---------- 做完之後 ----------
const rep = (n, knees, errors = [], more = {}) => ({ n, min: null, depth: null, front: true, errors, peaks: errors.length ? { cave: 100 - knees } : {}, start: n * 3, bottom: n * 3 + 1, end: n * 3 + 2, ...(knees === null ? {} : { knees }), ...more });
const GOOD = [1, 2, 3, 4, 5].map(n => rep(n, 118 + n)), BAD = [rep(1, 121), rep(2, 72, ['cave']), rep(3, 119), rep(4, 68, ['cave']), rep(5, 124)];
const side = n => ({ n, min: 58, level: 1, depth: 'good', errors: [], start: n * 3, end: n * 3 + 2 });
const sum = items => summarize('squat', items, 0, 30000);

test('每一下的提示：看了膝蓋的說「膝蓋沒有內夾」，沒看的才是「只數次數」；內夾的下一行會寫', () => {
    assert.equal(WORKOUTS.squat.toast(GOOD[0]), '第 1 下 · 膝蓋沒有內夾');
    assert.equal(WORKOUTS.squat.toast(BAD[1]), '第 2 下');
    assert.equal(WORKOUTS.squat.toast(rep(3, null)), '第 3 下 · 只數次數');
    assert.deepEqual([GOOD[0], BAD[1], rep(1, null)].map(frontText), ['膝蓋沒有內夾', '只看膝蓋', '只數次數']);
    assert.ok(!hasKnees({ knees: 120 }) && !hasKnees(null), '側面的那一下不算');
    assert.ok(KNEE_INFO.includes('正對手機') && KNEE_INFO.includes('側身'));
});

test('總結：都沒有內夾要說出來；不算進「到位」「沒有錯誤」的比例；和側面一起做時分開寫', () => {
    const good = sum(GOOD), bad = sum(BAD), mixed = sum([side(1), side(2), rep(3, 120), rep(4, null)]);
    assert.deepEqual([good.front, good.knees, good.clean, good.errors], [5, 5, 0, {}]);
    assert.deepEqual([bad.knees, bad.errors, bad.peaks], [5, { cave: 2 }, { cave: 32 }]);
    assert.deepEqual(describe(good), ['深蹲 5 下：面對手機的 5 下只看膝蓋', '每下約 2 秒', '膝蓋都沒有往內夾；側身才看得到蹲多深、上身有沒有太前傾']);
    assert.deepEqual(describe(bad).slice(2), ['要注意：膝蓋內夾 2 下', '最嚴重的一下：兩膝比兩腳窄 32%，超過 25% 算膝蓋內夾']);
    assert.equal(describe(mixed)[0], '深蹲 4 下：到位 2、再低一點 0、太淺 0；面對手機的 2 下，看得到膝蓋的 1 下');
    assert.equal(describe(mixed)[2], '看得到姿勢的每一下都沒有偵測到錯誤，面對手機的膝蓋也沒有往內夾');
    // 紀錄可能被改過：不是 1～front 的整數就整筆不用
    for (const s of [good, bad, mixed]) assert.ok(validSession(JSON.parse(JSON.stringify(s))));
    for (const knees of [0, 6, -1, 2.5, '3', null, {}]) {
        assert.ok(!validSession({ ...good, knees }), String(knees));
        assert.equal(kneesCount({ ...good, knees }), 0, String(knees));
    }
    assert.ok(!validSession({ ...sum([side(1)]), knees: 1 }), '沒有面對手機的，不會看到膝蓋');
});

test('成績單：沒有內夾的是藍色（不知道蹲多深，不算「做對」）、內夾的是黃色；存起來再讀一樣', () => {
    const s = { ...sum(BAD), marks: marksOf('squat', BAD) };
    assert.equal(s.marks, 'kckck');
    assert.equal(savedMarks(JSON.parse(JSON.stringify(s))), 'kckck');
    assert.deepEqual(legend(s.marks, '下').map(x => x.text), ['再改一點 2 下', '膝蓋沒有內夾 3 下']);
    assert.ok(tiles(sum([side(1), rep(2, 120)]), null).some(t => t.label === '面對手機' && t.value === '1 下'));
});

test('下次先改哪一件事、教練建議：有內夾先說膝蓋；都好就說換側身還看得到什麼，不說「只數得出次數」', () => {
    const facts = items => coachFacts(sum(items), null);
    assert.deepEqual(topFix(facts(BAD), BAD), { kind: 'fix', title: '膝蓋往外打開', why: '第 2、4 下：膝蓋往內夾了，往腳尖的方向打開。', id: 'cave' });
    const fix = topFix(facts(GOOD), GOOD);
    assert.equal(fix.title, '下一組側身做');
    assert.ok(fix.why.startsWith('膝蓋都沒有往內夾。'), fix.why);
    assert.ok(fixedAdvice(facts(GOOD)).every(x => !x.includes('只數')), fixedAdvice(facts(GOOD)).join());
    // 5 下只有 1 下（兩成）：可能是偵測跳一下，不說；3 下裡 1 下（三成）要說。分母是看了膝蓋的，不是側面的
    assert.equal(topFix(facts([rep(1, 70, ['cave']), ...GOOD.slice(1)]), []).title, '下一組側身做');
    assert.equal(topFix(facts([rep(1, 70, ['cave']), ...GOOD.slice(1, 3)]), []).title, '膝蓋往外打開');
    // 給 Gemini 的：說清楚看了什麼、沒看什麼
    const prompt = coachPrompt(facts([...GOOD, rep(6, null)]));
    assert.ok(prompt.includes('"面對手機、只看得到膝蓋有沒有往內夾的":5') && prompt.includes('"只數次數的（看不到姿勢）":1'), prompt);
});

test('語音問「做得怎樣」、智慧課表：都說看到了膝蓋', () => {
    const say = items => reportReply(WORKOUTS.squat, items, errorShort);
    assert.equal(say(GOOD), '深蹲 5 下，膝蓋沒有內夾，側身才看得到蹲多深');
    assert.equal(say(BAD), '深蹲 5 下，最常出現的是膝蓋內夾 2 下');
    assert.equal(say([rep(1, null)]), '深蹲 1 下，只數次數，側身才看得到姿勢');
    assert.equal(suggestStep('squat', [sum(GOOD)]).why, '上次 5 下都面對手機做；這次側身，才看得到蹲多深');
});

test('每一下膝蓋打開多少：全部面對手機才畫；門檻以下的長條一定低於虛線；成績圖卡一樣', () => {
    assert.deepEqual([GOOD, [side(1), GOOD[1]], [rep(1, null)], []].map(barKind), ['knees', 'depth', null, null]);
    const line = kneesHeight(rep(1, KNEE_BAR.line));
    assert.ok(kneesHeight(BAD[1]) < line && kneesHeight(GOOD[0]) > line);
    assert.deepEqual([20, 400].map(k => kneesHeight(rep(1, k))), [0.06, 1]);
    assert.deepEqual(repText('squat', BAD[1]), { title: '第 2 下，膝蓋內夾', note: '兩膝的距離是兩腳的 72%。膝蓋往內夾了，往腳尖的方向打開。' });
    assert.deepEqual(repText('squat', GOOD[0]), { title: '第 1 下，膝蓋沒有內夾', note: '兩膝比兩腳寬 19%，朝腳尖打開。' });
    const plan = cardPlan({ s: sum(BAD), marks: marksOf('squat', BAD), items: BAD });
    assert.deepEqual([plan.caption, plan.bars.length, plan.bars[1].mark], ['每一下膝蓋打開多少', 5, 'c']);
});

test('從正面畫的骨架：左腳在左邊、腳踩在地上、膝蓋照真的寬度；標準的樣子膝蓋朝腳尖打開；缺一個點不畫', async () => {
    const reps = await analyze({ yaw: 90, d: 3, mistake: 'cave' }), shot = film(session('squat', { yaw: 90, d: 3, mistake: 'cave' }), PHONES.桌上, { workout: 'squat' });
    const at = reps[2].bottom * 1000, frame = shot.frames.reduce((a, b) => (Math.abs(b.t - at) < Math.abs(a.t - at) ? b : a));
    const points = frame.landmarks.map(([x, y, , visibility]) => ({ x, y, visibility }));
    const you = userFront(points, 480, 640), wide = two => two[1][0] - two[0][0], knees = you.legs.map(l => l[1]);
    assert.ok(wide(you.ankles) > 0 && wide(knees) > 0, '左邊在左邊');
    assert.ok(Math.abs((you.ankles[0][1] + you.ankles[1][1]) / 2 - 158) < 1e-6);
    assert.ok(wide(knees) / wide(you.ankles) < 0.85, '內夾看得出來');
    const std = standardFront(you.ankles), stdKnees = [std.lines[0][2], std.lines[1][2]], stdFeet = [std.lines[0][3], std.lines[1][3]];
    assert.ok(Math.abs(wide(stdFeet) - wide(you.ankles)) < 1e-6 && wide(stdKnees) > wide(stdFeet), '一樣的腳寬，膝蓋比腳寬');
    // 背對鏡頭（左右相反）也一樣
    assert.ok(wide(userFront(points.map(p => ({ ...p, x: 1 - p.x })), 480, 640).ankles) > 0);
    const gone = points.map(p => ({ ...p }));
    gone[P.LEFT_KNEE].visibility = 0.1;
    assert.equal(userFront(gone, 480, 640), null);
    for (const bad of [null, [], points.slice(0, 20)]) assert.equal(userFront(bad, 480, 640), null);
});

// ---------- 實測、報表 ----------
test('實測「故意膝蓋內夾」：要面對手機；拍的時候沒有正對就當場說，側面的組照舊看有沒有側身', () => {
    assert.equal(conditionOf('squat', 'cave').facing, true);
    assert.equal(conditionOf('squat', 'heel').facing, undefined);
    const info = testInfo({ workout: 'squat', test: testMeta('A', 'cave', 'squat') });
    assert.deepEqual([info.condition, info.name, info.amount], ['cave', '故意膝蓋內夾', 5]);
    const watch = square => {
        const w = new SetWatch();
        for (let t = 0; t <= 10000; t += 100) w.add({ person: true, hint: { kind: 'ok' }, view: square ? 'front' : 'side', square }, t);
        return w;
    };
    assert.equal(setNote(watch(true), t => t, true), '');
    assert.ok(setNote(watch(false), t => t, true).includes('沒有正對手機，看不到膝蓋'));
    assert.ok(setNote(watch(true), t => t).includes('不是側面，看不到姿勢'));
    assert.equal(setNote(watch(false), t => t), '');
});

test('實測報表：看不到的不算漏掉、也不算沒事；故意內夾看有沒有正對手機，其他的錯看有沒有側身', () => {
    const info = condition => testInfo({ workout: 'squat', test: testMeta('A', condition, 'squat') });
    const set = (condition, items) => setResult(info(condition), items, 'reps', 1, condition + '.json', 'lite');
    // 故意內夾 5 下：抓到 3 下、1 下沒抓到、1 下沒有正對手機 → 3／4
    const knees = set('cave', [rep(1, 70, ['cave']), rep(2, 71, ['cave']), rep(3, 69, ['cave']), rep(4, 101), rep(5, null)]);
    // 做對的 10 下都面對手機：有看膝蓋的 9 下算數，報了 1 下
    const good = set('good', [...Array.from({ length: 8 }, (_, i) => rep(i + 1, 120)), rep(9, 80, ['cave']), rep(10, null)]);
    // 故意前傾，面對手機做的看不到：不算漏掉
    const lean = set('lean', [rep(1, 120), rep(2, 121), side(3), side(4), { ...side(5), errors: ['lean'] }]);
    const s = summarizeReport([knees, good, lean]), of = id => s.errors.find(e => e.condition === id);
    assert.deepEqual([of('cave').caught, of('cave').total, of('lean').caught, of('lean').total], [3, 4, 1, 3]);
    assert.deepEqual([s.falseAlarms.reps, s.falseAlarms.of], [1, 9]);
    assert.deepEqual(ruleTables([knees, good, lean])[0].lines[0].counts, { tp: 4, fn: 3, fp: 1, tn: 8 });
    assert.equal(countedText(knees), '5 下（沒有正對手機的 1 下看不到膝蓋）');
    assert.equal(verdictText(knees), '抓到 3／5 下');
});

test('看得到這種錯嗎：面對手機只看得到膝蓋、側面只看得到其他的；模型對照的四格也照這個算', () => {
    const see = (id, r) => canSee('squat', id, r);
    assert.deepEqual([see('cave', GOOD[0]), see('cave', rep(1, null)), see('cave', side(1))], [true, false, false]);
    assert.deepEqual([see('lean', GOOD[0]), see('lean', side(1)), see('good', rep(1, null)), see('good', GOOD[0]), see('good', side(1))], [false, true, false, true, true]);
    for (const bad of ['constructor', '__proto__', '', null, 5]) assert.equal(see(bad, side(1)), false, String(bad));
    const judged = (id, r) => canSee('squat', id, r), isTruth = id => id === 'good' || !!errorRule('squat', id);
    const r = errorCounts(['cave', 'cave', 'lean', 'good', 'good'], [BAD[1], side(2), GOOD[2], GOOD[3], rep(5, null)], { judged, isTruth });
    assert.deepEqual([r.counts, r.used, r.skipped], [{ tp: 1, fn: 0, fp: 0, tn: 1 }, 2, 3]);
    // AI 只學側面的錯：特徵、標記都沒有膝蓋內夾
    assert.deepEqual(sideRules('squat').map(x => x.id), ['lean', 'heel']);
    assert.deepEqual(sideRules('constructor'), []);
});

// ---------- tools/knees.mjs：拿公開資料考（只用自己做的 3D 火柴人，不用真的資料） ----------
// EC3D 格式的一段；inward：蹲到底時兩個膝蓋往中間靠幾成
const seq = (label, inward, subject = 'Sena') => {
    const frames = stick({ n: 75 }).frames.map(f => f.map(p => [...p])), n = frames.length;
    frames.forEach((f, i) => { const h = (1 - Math.cos(2 * Math.PI * i / (n - 1))) / 2; for (const j of [B.lKn, B.rKn]) f[j][0] *= 1 + 0.35 * h - (0.35 + inward) * h * (inward ? 1 : 0); });
    return { exercise: 'SQUAT', label, subject, frames };
};

test('工具：3D 骨架拍成手機正面的樣子：面對手機時人的左邊在畫面右邊、站遠變小、轉 90° 左右疊在一起', () => {
    const world = [stick({ n: 40 }).world[0]], x = (view, i) => frontView(world, view)[0][i].x, wide = view => x(view, P.LEFT_SHOULDER) - x(view, P.RIGHT_SHOULDER);
    assert.ok(wide({}) > 0.1);
    assert.ok(wide({ d: 3.5 }) < wide({ d: 2.5 }) * 0.75);
    assert.ok(Math.abs(wide({ yaw: 90 })) < 0.03 * wide({}) + 0.005);
    const body = frontView(world, {})[0].map(p => p.y);
    assert.ok(Math.min(...body) > 0 && Math.max(...body) < 1, '整個人在畫面裡');
    assert.deepEqual([SHOTS.length, FRONT.height > FRONT.width], [9, true]);
});

test('工具：故意內夾的抓到、正確的沒有報；每一段換 9 種拍法；資料壞掉的寫原因', async () => {
    const { rows, skipped, who } = await ec3dRows([seq(1, 0), seq(3, 0.4), seq(3, 0.4, 'Hugues'), { ...seq(1, 0), frames: [] }, { ...seq(1, 0), exercise: 'constructor' }]);
    const of = (label, picked) => rows.find(r => r.label === label && r.picked === picked);
    assert.equal(of(1, false).reps, 9);
    assert.ok(of(1, false).seen >= 6 && of(1, false).cave === 0, JSON.stringify(of(1, false)));
    for (const picked of [true, false]) assert.ok(of(3, picked).seen >= 6 && of(3, picked).cave === of(3, picked).seen, JSON.stringify(of(3, picked)));
    assert.equal(who.size, 0, '內夾的那幾段本來就該報，不列在「報了內夾的是誰」');
    assert.deepEqual(skipped.map(s => s.file), ['EC3D 第 4 段', 'EC3D 第 5 段']);
    assert.deepEqual(tally([rep(1, 120), rep(2, 70, ['cave']), rep(3, null), side(4)]), { reps: 3, seen: 2, cave: 1 });
});

test('工具：沒有的資料跳過、寫出來；檔案照 datasets/ 的位置讀；沒給資料夾時說怎麼用', async () => {
    assert.ok(reportLines({ missing: ['EC3D', 'MM-Fit'] }).join('\n').includes('沒有這些資料，跳過：EC3D、MM-Fit。'));
    const base = await mkdtemp(join(tmpdir(), 'knees-'));
    try {
        await mkdir(join(base, 'ec3d'));
        await writeFile(join(base, 'ec3d', 'ec3d.json'), JSON.stringify({ sequences: [seq(3, 0.4)] }));
        await main([base, '--out', join(base, 'report.md')]);
        const text = await readFile(join(base, 'report.md'), 'utf8');
        assert.match(text, /\| 膝蓋內夾（knees inward） \| 沒看過的 \| \d+／9 \| (\d+)／\1（100%） \|/);
        assert.ok(text.includes('沒有這些資料，跳過：MM-Fit、Mendeley、Zenodo。'), text);
    } finally {
        await rm(base, { recursive: true });
    }
    const error = console.error, said = [];
    console.error = line => said.push(line);
    try {
        for (const args of [[], ['--out'], ['datasets', '--out']]) await main(args);
    } finally {
        console.error = error;
        process.exitCode = 0;
    }
    assert.ok(said.length === 3 && said.every(x => x.startsWith('用法：')), said.join());
});
