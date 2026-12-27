// AI 判斷（11/4）：網站裡的 AI 模型（js/analysis/ai-model.js）和 js/analysis/ai-judge.js
//   模型檔的格式、每個動作都有；網站裡的模型就是這套程式訓練出來的（改了特徵、合成資料、真人的資料表要重新產生）；
//   訓練時沒看過的合成受測者猜得準；規則的判斷換成同一個說法；被改壞的不會當掉；量不到腳時寫出沒判斷（11/22）
import test from 'node:test';
import assert from 'node:assert/strict';
import MODELS from '../js/analysis/ai-model.js';
import { SURE, hasAiModel, aiJudge, aiJudgeFeatures, blindErrors, ruleJudge, judgeText, AI_MODEL, seenInTraining, judgeRep, judgeReps, judgeCell, aiLine, repScore, scoreLine, scoreAverage, aiLimit, explainRep, explainLine, modelSource } from '../js/analysis/ai-judge.js';
import { featureColumns, itemFeatures } from '../js/analysis/features.js';
import { sideRules } from '../js/analysis/form.js';
import { trainModel, modelClasses, predictModel } from '../js/analysis/forest.js';
import { analyzeOne } from '../js/data/report-core.js';
import { buildDataset } from '../tools/dataset.mjs';
import { syntheticSet, syntheticSubject } from './synthetic-sets.mjs';
import { readFile } from 'node:fs/promises';
import { readRowsTable } from '../tools/real-mix.mjs';
import { cartoonRows, withoutFeet } from '../tools/train.mjs';
import { learnedLimit } from '../tools/evaluate.mjs';

// AI 判斷那一句的開頭（12/15：深蹲、伏地挺身另外用了 Mendeley 公開資料的真人；12/23：伏地挺身、弓箭步再加 MM-Fit 的；棒式只用火柴人）
const DEMO = 'AI 判斷（示範：模型是用合成資料訓練的，不是真人）：';
const SQUAT = 'AI 判斷（模型用火柴人和 22 段真人錄影（公開資料）訓練）：';
const PUSHUP = 'AI 判斷（模型用火柴人和 35 段真人錄影（公開資料）訓練）：';
const LUNGE = 'AI 判斷（模型用火柴人和 12 段真人錄影（公開資料）訓練）：';
const table = async name => readRowsTable(await readFile(new URL('../tools/data/' + name, import.meta.url), 'utf8'));

test('模型檔：四個動作各一個，特徵、標記照 features.js、form.js；寫明是合成資料訓練的、另外用了幾段真人的錄影；選 YOLO 時用的另外一組', () => {
    assert.equal(MODELS.version, 1);
    assert.deepEqual(MODELS.models.map(m => m.workout), ['squat', 'lunge', 'pushup', 'plank']);
    for (const m of MODELS.models) {
        assert.equal(m.type, 'random-forest');
        assert.deepEqual(m.features, featureColumns(m.workout).map(c => c.key));
        assert.deepEqual(m.classes, modelClasses(m.workout));
        assert.equal(m.trees.length, 100);
        assert.ok(hasAiModel(m.workout));
    }
    for (const id of ['free', 'constructor', '__proto__', '', null]) assert.equal(hasAiModel(id), false);
    assert.equal(AI_MODEL.synthetic, true);
    assert.deepEqual(AI_MODEL.subjects, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    // 公開資料的真人（tools/train.mjs --real）：只記幾段，代號是資料集的（s001、m00），和實測的代號分得開
    assert.deepEqual(AI_MODEL.real, { squat: 22, pushup: 35, lunge: 12 });
    assert.deepEqual(Object.fromEntries(Object.entries(MODELS.real).map(([w, r]) => [w, r.dataset])), { squat: 'Mendeley', pushup: 'Mendeley、MM-Fit', lunge: 'MM-Fit' });
    assert.ok([MODELS.real, MODELS.yolo.real].every(o => Object.values(o).every(r => r.subjects.every(s => /^(s\d{3}|m\d{2})$/.test(s)))));
    const said = n => '模型用火柴人和 ' + n + ' 段真人錄影（公開資料）訓練', demo = '示範：模型是用合成資料訓練的，不是真人';
    assert.deepEqual(['squat', 'pushup', 'lunge', 'plank'].map(w => modelSource(w)), [said(22), said(35), said(12), demo]);
    for (const id of ['free', 'constructor', '__proto__', '', null]) for (const f of [undefined, 'yolo']) assert.equal(modelSource(id, f), demo);
    // 選 YOLO 時用的（12/23）：三個動作各一個，標記一樣（要看腳的那種 YOLO 永遠不會說）；棒式沒有真人的，和 MediaPipe 用同一個
    assert.deepEqual(MODELS.yolo.models.map(m => m.workout), ['squat', 'lunge', 'pushup']);
    for (const m of MODELS.yolo.models) {
        assert.deepEqual([m.features, m.classes, m.trees.length], [featureColumns(m.workout).map(c => c.key), modelClasses(m.workout), 100]);
    }
    assert.deepEqual(AI_MODEL.yolo, { squat: 22, lunge: 11, pushup: 33 });
    assert.deepEqual(['squat', 'pushup', 'lunge', 'plank'].map(w => modelSource(w, 'yolo')), [said(22), said(33), said(11), demo]);
});

// 改了特徵、合成資料或訓練的程式卻沒重新產生 ai-model.js，網站上的 AI 判斷就和訓練時比的不一樣：這裡重新訓練一次比對
test('網站裡的模型就是這套程式訓練出來的（不一樣就要重新產生：node tools/train.mjs --synthetic A,B,C,D,E,F,G,H --real tools/data/mendeley-rows.json,tools/data/mmfit-rows.json --yolo tools/data/yolo-rows.json --cv --module js/analysis/ai-model.js）', async () => {
    const rows = await cartoonRows(MODELS.subjects);
    // 真人的資料表接在火柴人後面（和 tools/train.mjs 一樣的順序，森林照列的順序抽樣）
    const real = [...await table('mendeley-rows.json'), ...await table('mmfit-rows.json')], yolo = await table('yolo-rows.json');
    assert.deepEqual([...new Set(real.map(r => r.workout))].sort(), ['lunge', 'pushup', 'squat']);
    const all = rows.concat(real), byYolo = withoutFeet(rows).concat(yolo);
    for (const m of MODELS.models) assert.equal(JSON.stringify(trainModel(m.workout, all)), JSON.stringify(m), m.workout);
    for (const m of MODELS.yolo.models) assert.equal(JSON.stringify(trainModel(m.workout, byYolo)), JSON.stringify(m), 'YOLO ' + m.workout);
    // 資料表的人數和模型檔寫的一樣
    for (const [list, file] of [[real, MODELS.real], [yolo, MODELS.yolo.real]]) {
        for (const [w, r] of Object.entries(file)) assert.deepEqual(r.subjects, [...new Set(list.filter(x => x.workout === w).map(x => x.subject))].sort(), w);
    }
});

// 12/28：以前做出來的錯都很大，標準以內的一點點偏差 AI 沒看過，弓箭步前傾 17° 就說錯（標準 30°）、屁股高 10° 就說太高（標準 20°）：
//   物理治療師標「做對」的真人（REHAB24-6，側面）弓箭步 33 下只說對 19 下、手撐桌子的伏地挺身 46 下只說對 22 下（docs/score.md「AI 和規則用同一把尺」）
test('AI 和規則用同一把尺：每一種錯，數字慢慢加大，AI 改口的地方和標準差不到一成；到標準的八成還是做對，超過兩成五就說得出是哪一種錯', async () => {
    const real = [...await table('mendeley-rows.json'), ...await table('mmfit-rows.json')], yolo = await table('yolo-rows.json'), cartoon = await cartoonRows(MODELS.subjects);
    for (const [who, models, people] of [['MediaPipe', MODELS.models, real], ['YOLO', MODELS.yolo.models, yolo]]) {
        for (const model of models) {
            const own = people.filter(r => r.workout === model.workout), rows = own.length ? own : cartoon;
            for (const rule of sideRules(model.workout).filter(r => who === 'MediaPipe' || !r.feet)) {
                const name = who + ' ' + model.workout + ' ' + rule.id, limit = rule.why.limit, learned = learnedLimit(model, rows, rule.id);
                assert.ok(Math.abs(learned - limit) <= limit * 0.1, name + '：AI ' + learned + '、標準 ' + limit);
                // 做對的人的典型樣子，只把這一種錯的數字換掉（塌腰、屁股太高是同一個數字的正負）
                const good = rows.filter(r => r.workout === model.workout && r.condition === 'good'), typical = {};
                for (const key of model.features) { const v = good.map(r => r.features[key]).filter(x => typeof x === 'number').sort((a, b) => a - b); typical[key] = v.length ? v[v.length >> 1] : null; }
                const say = v => predictModel(model, { ...typical, [rule.id]: v, ...({ sag: { pike: -v }, pike: { sag: -v } }[rule.id] || {}) }).label;
                assert.deepEqual([say(limit * 0.8), say(limit * 1.25)], ['good', rule.id], name);
            }
        }
    }
});

// 12/28：火柴人的棒式從頭到尾姿勢一樣，「塌腰」「屁股太高」永遠一正一負，晃動也只有做對的量得到。看哪一個都考 100 分，AI 就會拿不相干的當替身：
//   換 10 個亂數種子重練，每一種組合只答對 52%～90%；塌腰 18～22° 的真人（EC3D，標準 16°）被說成做對（docs/score.md「棒式的 AI 會拿不相干的數字當替身」）
test('塌腰、屁股太高：AI 看的是那一個數字；另一邊的數字、晃動是多少，答案都一樣（棒式、伏地挺身）', async () => {
    const real = [...await table('mendeley-rows.json'), ...await table('mmfit-rows.json')], yolo = await table('yolo-rows.json'), cartoon = await cartoonRows(MODELS.subjects);
    for (const [who, models, people] of [['MediaPipe', MODELS.models, real], ['YOLO', MODELS.yolo.models, yolo]]) {
        for (const model of models.filter(m => m.workout === 'plank' || m.workout === 'pushup')) {
            const good = [...people, ...cartoon].filter(r => r.workout === model.workout && r.condition === 'good'), typical = {}, limits = Object.fromEntries(sideRules(model.workout).map(r => [r.id, r.why.limit]));
            for (const key of model.features) { const v = good.map(r => r.features[key]).filter(x => typeof x === 'number').sort((a, b) => a - b); typical[key] = v.length ? v[v.length >> 1] : null; }
            for (const [id, other] of [['sag', 'pike'], ['pike', 'sag']]) for (const size of [0.8, 1.25, 1.5, 2]) {
                // 另一邊：剛好相反（整次姿勢都一樣）、零、快要超過標準（撐上去時經過另一邊）；晃動：量不到、很穩、真人那麼多
                for (const side of [-limits[id] * size, 0, limits[other] * 0.8]) for (const holdSway of [null, 0.3, 3, 8]) {
                    const f = { ...typical, ...(model.workout === 'plank' ? { holdSway } : {}), [id]: limits[id] * size, [other]: side };
                    assert.equal(predictModel(model, f).label, size < 1 ? 'good' : id, who + ' ' + model.workout + ' ' + JSON.stringify(f));
                }
            }
        }
    }
});

// 12/22：改相似度的算法時，只用火柴人訓練的弓箭步模型學成「分數沒那麼高就是做錯」（火柴人做對的接近 100 分，真人多半 80～95 分），
// MM-Fit 真人的弓箭步說做對的從 87% 掉到 4%；上面那項只核對「和訓練出來的一樣」，抓不到這種。真人的錄製檔不放進 repo，用量到的中位數守著
test('真人沒做錯的典型數字（MM-Fit 弓箭步、Mendeley 深蹲和伏地挺身的中位數）：相似度 80～95 分，AI 都要說做對', () => {
    const real = {
        lunge: { min: 78, seconds: 1.2, sway: 14, lean: 3.5, knee: -7 },
        squat: { min: 78, seconds: 1.2, sway: 4.7, stalls: 0, lean: 37, heel: -1.7 },
        pushup: { min: 84, seconds: 0.9, stalls: 0, sag: -0.4, pike: -1.2 }
    };
    for (const [id, f] of Object.entries(real)) {
        for (const similarity of [80, 85, 90, 95]) assert.equal(aiJudgeFeatures(id, { ...f, similarity }).label, 'good', id + ' 相似度 ' + similarity);
    }
});

// 12/23 量過（docs/score.md）：真人做對的一下，分數以前多半只有 50～75 分（弓箭步的 AI 沒看過真人、深蹲再好也只有八成多的把握、蹲得深反而扣分）
//   數字是五份公開資料裡做對的中位數（MediaPipe 三個動作、YOLO 三個動作；YOLO 量不到腳）
test('真人做對的典型數字，AI 評分要在 85 分以上；蹲得比示範深（膝蓋 45°）也一樣；真的做錯的在 30 分以下', () => {
    const at = (id, f, family) => repScore(id, { min: f.min, similarity: f.similarity }, aiJudgeFeatures(id, f, family));
    const good = {
        squat: { min: 75, seconds: 1.3, similarity: 96, sway: 5, stalls: 0, lean: 36.8, heel: -1.6 },
        lunge: { min: 78, seconds: 1.2, similarity: 88, sway: 13.7, lean: 3.5, knee: -7.5 },
        pushup: { min: 86, seconds: 0.9, similarity: 96, stalls: 0, sag: -0.4, pike: -1 }
    };
    const yolo = {
        squat: { min: 74, seconds: 1.3, similarity: 96, sway: 2.5, stalls: 0, lean: 29.4, heel: null },
        lunge: { min: 90, seconds: 1.2, similarity: 94, sway: 9.2, lean: 5.5, knee: null },
        pushup: { min: 79, seconds: 1.1, similarity: 94, stalls: 0, sag: -5.5, pike: 4.2 }
    };
    for (const [id, f] of Object.entries(good)) assert.ok(at(id, f) >= 85, id + ' ' + at(id, f));
    for (const [id, f] of Object.entries(yolo)) assert.ok(at(id, f, 'yolo') >= 85, 'YOLO ' + id + ' ' + at(id, f, 'yolo'));
    const deep = { ...good.squat, min: 45, lean: 40 };
    assert.ok(at('squat', deep) >= 85, '蹲得深 ' + at('squat', deep));
    for (const [id, wrong] of [['squat', { heel: 30 }], ['squat', { lean: 65 }], ['lunge', { knee: 25 }], ['lunge', { lean: 42 }], ['pushup', { sag: 27, pike: -27 }]]) {
        assert.ok(at(id, { ...good[id], ...wrong }) <= 30, id + ' ' + JSON.stringify(wrong) + ' ' + at(id, { ...good[id], ...wrong }));
    }
});

// 選 YOLO 時（12/23）：每一下寫著是 YOLO 量的（tracker.js 的 family），AI 判斷、解釋、那一句都用 YOLO 自己的模型
test('YOLO 量的那幾下用 YOLO 自己的模型；棒式沒有，用一樣的；不認得的 family 當作 MediaPipe', () => {
    const f = { min: 95, seconds: 1.1, similarity: 93, sway: 12, lean: 12, knee: null };
    const rep = family => ({ n: 1, start: 0, end: 1.1, min: 95, similarity: 93, sway: 12, errors: [], features: { lean: 12, knee: null }, ...(family ? { family } : {}) });
    const mine = judgeRep('lunge', rep('yolo')).ai, other = judgeRep('lunge', rep()).ai;
    assert.deepEqual(mine, aiJudgeFeatures('lunge', f, 'yolo'));
    assert.deepEqual(other, aiJudgeFeatures('lunge', f));
    assert.notDeepEqual(mine, other, '兩個模型不一樣');
    for (const family of ['constructor', '__proto__', 'mediapipe', null]) assert.deepEqual(aiJudgeFeatures('lunge', f, family), other, String(family));
    const hold = { holdSway: 1, sag: 2, pike: -2 };
    assert.deepEqual(aiJudgeFeatures('plank', hold, 'yolo'), aiJudgeFeatures('plank', hold));
    const line = aiLine('lunge', [rep('yolo')], [judgeRep('lunge', rep('yolo'))]);
    assert.ok(line.startsWith('AI 判斷（模型用火柴人和 11 段真人錄影（公開資料）訓練）：'), line);
    assert.notEqual(aiLimit('lunge', f, 'lean', 'yolo'), null);
    assert.match(explainRep('lunge', rep('yolo'), mine), /^上身前傾 12°/);
});

test('訓練時沒看過的合成受測者（K）：AI 判斷猜得準；和直接用特徵猜的一樣', async () => {
    let hit = 0, n = 0;
    for (const set of syntheticSubject('K')) {
        const r = await analyzeOne(set.text);
        for (const item of r.items) {
            const j = aiJudge(r.info.workout, item);
            assert.ok(j.confidence > 0 && j.confidence <= 1);
            assert.ok(modelClasses(r.info.workout).includes(j.label));
            n++;
            if (j.label === r.info.condition) hit++;
        }
    }
    assert.equal(n, 63);
    assert.ok(hit >= 55, hit + '／63');
    // 被改壞的一下、不認得的動作
    assert.equal(aiJudge('free', {}), null);
    assert.equal(aiJudge('constructor', {}), null);
    for (const item of [null, 'x', {}, { features: 'lean' }, { min: '90', features: { lean: '60' } }]) {
        const j = aiJudge('squat', item);
        assert.ok(['good', 'lean', 'heel'].includes(j.label));
    }
    assert.deepEqual(aiJudgeFeatures('squat', { lean: 70, heel: 0 }), aiJudge('squat', { features: { lean: 70, heel: 0 } }));
});

test('規則的判斷：沒報錯是做對；好幾種取超過門檻最多的；不認得的代號不算；中文', () => {
    assert.equal(ruleJudge('squat', [], {}), 'good');
    assert.equal(ruleJudge('squat', ['heel'], { heel: 20 }), 'heel');
    assert.equal(ruleJudge('squat', ['lean', 'heel'], { lean: 55, heel: 21 }), 'heel');
    assert.equal(ruleJudge('squat', ['lean', 'heel'], { lean: 75, heel: 15 }), 'lean');
    assert.equal(ruleJudge('squat', ['constructor', 'knee'], {}), 'good');
    assert.equal(ruleJudge('squat', 'lean', null), 'good');
    assert.equal(ruleJudge('plank', ['pike', 'sag'], { sag: 30, pike: -30 }), 'sag');
    assert.equal(judgeText('good'), '做對');
    assert.equal(judgeText('heel'), '腳跟離地');
});

test('訓練時看過的受測者：同一個代號、同樣是合成的才算', () => {
    assert.equal(seenInTraining('A', true), true);
    assert.equal(seenInTraining('A', false), false);
    assert.equal(seenInTraining('K', true), false);
    assert.equal(seenInTraining('constructor', true), false);
});

test('一組的 AI 判斷（11/7：重播分析、運動中的提示、運動總結共用）：每一下 AI 和規則各判成什麼', async () => {
    const r = await analyzeOne(syntheticSet('K', 'squat', 'heel', 1).text);
    const judged = judgeReps('squat', r.items);
    assert.equal(judged.length, 5);
    judged.forEach((j, i) => {
        const it = r.items[i];
        // 運動中每一下的提示（judgeRep）和一組一起算（judgeReps）一樣；和分開算 AI、規則也一樣
        assert.deepEqual(judgeRep('squat', it), j);
        assert.deepEqual(j.ai, aiJudge('squat', it));
        assert.equal(j.rule, ruleJudge('squat', it.errors, itemFeatures('squat', it)));
    });
    // 沒有模型的動作、不認得的動作、不是陣列：null
    assert.equal(judgeRep('free', r.items[0]), null);
    assert.equal(judgeRep('constructor', r.items[0]), null);
    assert.equal(judgeReps('constructor', r.items), null);
    assert.equal(judgeReps('squat', 'x'), null);
    // 被改壞的一下：什麼都沒量到，不判（12/22；以前說做對）
    assert.equal(judgeRep('squat', null), null);
    assert.equal(judgeRep('squat', { n: 1, min: 80, errors: [], features: 'x' }), null);
    // 一下的寫法：判斷（把握，四捨五入的 %）
    assert.equal(judgeCell({ label: 'heel', confidence: 0.934 }), '腳跟離地（93%）');
    assert.equal(judgeCell({ label: 'good', confidence: 1 }), '做對（100%）');
});

test('AI 判斷那一句（11/7）：各判成幾下照模型的標記順序、和規則不一樣的寫第幾下；棒式的單位是「次」', () => {
    const reps = [1, 2, 3, 4, 5].map(n => ({ n }));
    const j = (ai, rule) => ({ ai: { label: ai, confidence: 0.9 }, rule });
    assert.equal(aiLine('squat', reps, [j('heel', 'heel'), j('good', 'good'), j('heel', 'good'), j('good', 'good'), j('lean', 'lean')]),
        SQUAT + '做對 2 下、上身前傾 1 下、腳跟離地 2 下；和規則一樣 4 下、不一樣 1 下（第 3 下）');
    assert.equal(aiLine('plank', reps.slice(0, 2), [j('sag', 'sag'), j('sag', 'pike')]),
        DEMO + '塌腰 2 次；和規則一樣 1 次、不一樣 1 次（第 2 次）');
    // 第幾下用每一下自己的編號（重播只錄到後面幾下時，從錄到的那一下開始數）
    assert.equal(aiLine('pushup', [{ n: 7 }, { n: 8 }], [j('pike', 'good'), j('good', 'good')]),
        PUSHUP + '做對 1 下、屁股太高 1 下；和規則一樣 1 下、不一樣 1 下（第 7 下）');
    // 沒有判斷、對不上、不認得的動作：空字串（畫面上收起來）
    assert.equal(aiLine('squat', [], []), '');
    assert.equal(aiLine('squat', reps, null), '');
    assert.equal(aiLine('squat', reps.slice(0, 2), [j('good', 'good')]), '');
    assert.equal(aiLine('constructor', reps.slice(0, 1), [j('good', 'good')]), '');
    assert.equal(aiLine('free', reps.slice(0, 1), [j('good', 'good')]), '');
});

test('AI 動作評分（11/10）：每一下 = AI 覺得做對的把握（7 成以上算滿，12/23）× 相似度（棒式、算不出相似度只看把握）；一組的那一句；合成受測者 K 做對的高、故意做錯的低', async () => {
    assert.equal(SURE, 0.7);
    assert.equal(repScore('squat', { similarity: 96 }, { good: 0.98 }), 96);
    assert.equal(repScore('squat', { similarity: 96 }, { good: 0.7 }), 96, '7 成就算滿');
    assert.equal(repScore('squat', { similarity: 96 }, { good: 0.35 }), 48, '一半的一半');
    assert.equal(repScore('squat', { similarity: 90 }, { good: 0.03 }), 4);
    assert.equal(repScore('squat', {}, { good: 0.63 }), 90);
    assert.equal(repScore('squat', { similarity: null }, { good: 0.5 }), 71);
    assert.equal(repScore('squat', { similarity: 150 }, { good: 2 }), 100, '被改壞的數字夾在範圍裡');
    assert.equal(repScore('squat', { similarity: -5 }, { good: -1 }), 0);
    assert.equal(repScore('squat', null, { good: 0.5 }), 71);
    // 夠不夠深（12/23）：到位的不扣，沒到位的每差 1° 少 1.5%；棒式、沒有角度的不看
    // 深蹲看大腿離水平幾度，不看膝蓋（12/23，docs/standards.md）
    assert.deepEqual([-20, 5, 6, 15, 30, 80].map(level => repScore('squat', { similarity: 100, min: 100, level }, { good: 1 })), [100, 100, 99, 85, 63, 0]);
    assert.deepEqual(['pushup', 'lunge', 'plank', 'free', 'constructor'].map(w => repScore(w, { similarity: 100, min: 105 }, { good: 1 })), [85, 93, 100, 100, 100]);
    assert.equal(repScore('squat', { similarity: 90, min: NaN }, { good: 1 }), 90);
    for (const bad of [null, {}, { good: NaN }, { good: '1' }, { good: Infinity }]) assert.equal(repScore('squat', { similarity: 90 }, bad), null);
    const reps = [{ n: 1, similarity: 96 }, { n: 2, similarity: 90 }, { n: 3, similarity: 95 }];
    const judged = [{ ai: { good: 0.98 } }, { ai: { good: 0.03 } }, { ai: { good: 1 } }];
    assert.equal(scoreLine('squat', reps, judged), 'AI 評分（每一下 0～100 分：AI 覺得做對的把握 × 和示範動作有多像 × 夠不夠深）：平均 65 分；最好第 1 下 96 分、最差第 2 下 4 分');
    assert.equal(scoreLine('plank', [{ n: 1 }], [{ ai: { good: 0.63 } }]), 'AI 評分（每一次 0～100 分：AI 覺得做對的把握）：90 分');
    assert.equal(scoreLine('squat', [{ n: 4, similarity: 90 }, { n: 5, similarity: 90 }], [{ ai: { good: 1 } }, { ai: { good: 1 } }]),
        'AI 評分（每一下 0～100 分：AI 覺得做對的把握 × 和示範動作有多像 × 夠不夠深）：每一下都是 90 分');
    // 沒有編號的（實測報表的資料）照順序
    assert.match(scoreLine('squat', [{ similarity: 90 }, { similarity: 50 }], [{ ai: { good: 1 } }, { ai: { good: 1 } }]), /最好第 1 下 90 分、最差第 2 下 50 分$/);
    // 沒有模型的動作、對不上、空的、不認得的動作
    for (const [id, r, j] of [['free', reps, judged], ['squat', reps, judged.slice(1)], ['squat', [], []], ['constructor', reps, judged], ['squat', reps, null]]) {
        assert.equal(scoreLine(id, r, j), '');
        assert.equal(scoreAverage(id, r, j), null);
    }
    // 平均幾分（11/8 追加 2：AI 全自動換動作時講出來）：和那一句的平均一樣；算不出分數的那一下不算
    assert.equal(scoreAverage('squat', reps, judged), 65);
    assert.equal(scoreAverage('plank', [{ n: 1 }], [{ ai: { good: 0.63 } }]), 90);
    assert.equal(scoreAverage('squat', [{ similarity: 90 }, { similarity: 50 }], [{ ai: { good: 1 } }, { ai: null }]), 90);
    assert.equal(scoreAverage('squat', [{ similarity: 90 }], [{ ai: { good: NaN } }]), null);
    // 合成受測者 K（訓練時沒看過）：分數和紅綠燈說的是同一件事（12/28）：超過標準的 30 分以下，沒超過的 85 分以上，故意做錯但是差一點點的也一樣
    for (const [id, conditions] of [['squat', ['good', 'lean', 'heel']], ['pushup', ['good', 'sag', 'pike']], ['lunge', ['good', 'lean', 'knee']], ['plank', ['good', 'sag', 'pike']]]) {
        for (const condition of conditions) {
            const { items } = await analyzeOne(syntheticSet('K', id, condition, 1).text), j = judgeReps(id, items);
            items.forEach((it, i) => {
                const v = repScore(id, it, j[i].ai);
                assert.ok(it.errors.length ? v <= 30 : v >= 85, id + ' ' + condition + ' 第 ' + (i + 1) + ' 下：' + v + ' 分，規則說 ' + (it.errors.join('、') || '做對'));
            });
        }
    }
});

test('AI 解釋（11/11）：AI 的界線和一格一格試的一樣；判成錯誤、做對、看不到的寫法；一組最差的那一下', async () => {
    // 一格一格試（0.1 一格，最多規則門檻的 3 倍）：和 aiLimit 只試門檻旁邊那一格的結果要一樣
    const MIRROR = { sag: 'pike', pike: 'sag' };
    const scan = (id, f, e) => {
        const model = MODELS.models.find(m => m.workout === id);
        const limit = { squat: { lean: 50, heel: 14 }, lunge: { lean: 30, knee: 10 } }[id];
        const top = limit ? Math.round(limit[e] * 30) : 3000;
        for (let i = 0; i <= top; i++) {
            const x = { ...f, [e]: i / 10 };
            if (MIRROR[e]) x[MIRROR[e]] = -i / 10;
            if (predictModel(model, x).label === e) return i / 10;
        }
        return null;
    };
    let checked = 0;
    for (const [id, c] of [['squat', 'good'], ['squat', 'heel'], ['lunge', 'knee'], ['pushup', 'sag'], ['plank', 'pike']]) {
        const r = await analyzeOne(syntheticSet('K', id, c, 1).text);
        for (const it of r.items) {
            const f = itemFeatures(id, it);
            for (const e of modelClasses(id).slice(1)) {
                const fast = aiLimit(id, f, e), slow = scan(id, f, e);
                if (id === 'squat' || id === 'lunge') assert.equal(fast, slow, id + ' ' + e);
                else assert.ok(fast === slow || (fast === null && slow > 0), id + ' ' + e + ' ' + fast + ' ' + slow);
                checked++;
            }
        }
    }
    assert.ok(checked >= 50);
    assert.equal(aiLimit('free', {}, 'lean'), null);
    assert.equal(aiLimit('squat', {}, 'constructor'), null);
    assert.equal(aiLimit('squat', {}, 'knee'), null, '深蹲沒有膝超過腳尖');
    // 寫法：判成腳跟離地；判成做對（每一種錯誤的數字和界線）；看不到那個數字
    const heel = { features: { lean: 30, heel: 25 } };
    const limit = aiLimit('squat', heel.features, 'heel');
    assert.equal(explainRep('squat', heel, { label: 'heel' }), '腳跟比站直時高 25%，AI 覺得超過約 ' + Math.round(limit) + '% 就算腳跟離地（規則是 12%）');
    assert.match(explainRep('squat', { features: { lean: 20, heel: 2 } }, { label: 'good' }), /^上身前傾 20°（AI 覺得超過約 \d+° 才算上身前傾）、腳跟比站直時高 2%（約 \d+%）$/);
    assert.equal(explainRep('squat', { features: { lean: 70, heel: null } }, { label: 'heel' }), '看不到腳跟比站直時高，AI 是看其他數字判成腳跟離地的');
    assert.match(explainRep('squat', { features: { lean: 20, heel: null } }, { label: 'good' }), /、腳跟比站直時高看不到$/);
    for (const [id, ai] of [['free', { label: 'good' }], ['squat', null], ['squat', { label: 'knee' }]]) assert.equal(explainRep(id, heel, ai), '');
    // 一組：分數最差的那一下（合成受測者 K 故意腳跟離地）
    const r = await analyzeOne(syntheticSet('K', 'squat', 'heel', 1).text);
    const judged = judgeReps('squat', r.items);
    const scores = r.items.map((it, i) => repScore('squat', it, judged[i].ai));
    const worst = scores.indexOf(Math.min(...scores));
    assert.equal(explainLine('squat', r.items, judged), 'AI 解釋（最差的第 ' + (worst + 1) + ' 下，判成' + judgeText(judged[worst].ai.label) + '）：' + explainRep('squat', r.items[worst], judged[worst].ai));
    assert.match(explainLine('plank', [{ n: 1, features: { sag: 0, pike: 1 } }], [{ ai: { label: 'good', good: 1 } }]), /^AI 解釋（第 1 次，判成做對）：/);
    for (const [id, reps, j] of [['free', r.items, judged], ['squat', r.items, judged.slice(1)], ['squat', [], []], ['squat', r.items, null]]) assert.equal(explainLine(id, reps, j), '');
});

// 11/22：用 YOLO（沒有腳跟、腳尖）時腳的數字量不到，AI 會走「腳沒問題」那一邊（墊腳跟的也判成做對），要寫出來沒判斷
test('量不到腳（11/22，用 YOLO 時）：哪些錯判斷不了；那一句寫出哪幾下沒判斷；合成受測者 K 墊腳跟拿掉腳的數字', async () => {
    // 判斷不了：要看腳的錯（form.js 的 feet），這一下的數字是 null、沒有、不是數字
    assert.deepEqual(blindErrors('squat', { lean: 20, heel: null }), ['heel']);
    assert.deepEqual(blindErrors('squat', { lean: 20 }), ['heel']);
    assert.deepEqual(blindErrors('squat', { lean: 20, heel: '3' }), ['heel']);
    assert.deepEqual(blindErrors('squat', { lean: 20, heel: Infinity }), ['heel']);
    assert.deepEqual(blindErrors('squat', null), ['heel']);
    assert.deepEqual(blindErrors('squat', { lean: null, heel: 3 }), [], '上身前傾不用看腳');
    assert.deepEqual(blindErrors('lunge', { lean: 10, knee: NaN }), ['knee']);
    for (const id of ['pushup', 'plank']) assert.deepEqual(blindErrors(id, {}), [], id + ' 沒有要看腳的錯');
    for (const id of ['free', 'constructor', '__proto__', null]) assert.deepEqual(blindErrors(id, {}), []);
    assert.deepEqual(aiJudgeFeatures('squat', { lean: 20, heel: null }).blind, ['heel']);
    assert.deepEqual(aiJudgeFeatures('squat', { lean: 20, heel: 2 }).blind, []);
    // 那一句：每一下都量不到（YOLO）、只有幾下（MediaPipe 腳出了畫面）、只有一下；都量得到時不寫
    const reps = [1, 2, 3].map(n => ({ n }));
    const j = (label, blind) => ({ ai: { label, confidence: 0.9, blind }, rule: 'good' });
    assert.equal(aiLine('squat', reps, [j('good', ['heel']), j('good', ['heel']), j('good', ['heel'])]),
        SQUAT + '做對 3 下；和規則一樣 3 下；每一下都量不到腳跟、腳尖，沒判斷「腳跟離地」');
    assert.equal(aiLine('lunge', reps, [j('good', []), j('lean', ['knee']), j('good', [])]),
        LUNGE + '做對 2 下、上身前傾 1 下；和規則一樣 2 下、不一樣 1 下（第 2 下）；第 2 下量不到腳跟、腳尖，沒判斷「膝超過腳尖」');
    assert.equal(aiLine('squat', reps.slice(0, 1), [j('good', ['heel'])]), SQUAT + '做對 1 下；和規則一樣 1 下；這一下量不到腳跟、腳尖，沒判斷「腳跟離地」');
    assert.equal(aiLine('squat', reps.slice(0, 1), [j('good', [])]), SQUAT + '做對 1 下；和規則一樣 1 下');
    // 合成受測者 K（訓練時沒看過）故意墊腳跟的深蹲：腳的數字在時照常判成腳跟離地、不寫；
    // 拿掉腳的數字（像 YOLO：規則也不判腳跟離地）→ AI 每一下都判成做對，那一句寫出每一下都沒判斷腳跟離地
    const r = await analyzeOne(syntheticSet('K', 'squat', 'heel', 1).text);
    const seen = judgeReps('squat', r.items);
    assert.ok(seen.every(x => x.ai.blind.length === 0));
    assert.ok(seen.filter(x => x.ai.label === 'heel').length >= 4, JSON.stringify(seen.map(x => x.ai.label)));
    assert.doesNotMatch(aiLine('squat', r.items, seen), /量不到/);
    const yolo = r.items.map(it => ({ ...it, errors: (it.errors || []).filter(e => e !== 'heel'), features: { ...it.features, heel: null } }));
    const blind = judgeReps('squat', yolo);
    assert.ok(blind.every(x => x.ai.label === 'good' && x.ai.blind.join() === 'heel'), JSON.stringify(blind.map(x => x.ai)));
    assert.equal(aiLine('squat', yolo, blind), SQUAT + '做對 5 下；和規則一樣 5 下；每一下都量不到腳跟、腳尖，沒判斷「腳跟離地」');
});

test('正面也數（12/14）：正面數的那一下 AI 不判（null）；那一句只算判了的，最後寫看不清楚姿勢的幾下沒判；全部正面就沒有這一句', () => {
    const front = { n: 3, min: null, depth: null, errors: [], start: 6, end: 7.6, front: true };
    assert.equal(judgeRep('squat', front), null);
    const reps = [1, 2, 3, 4].map(n => ({ n }));
    const j = (ai, rule) => ({ ai: { label: ai, confidence: 0.9 }, rule });
    assert.equal(aiLine('squat', reps, [j('good', 'good'), j('heel', 'good'), null, null]),
        SQUAT + '做對 1 下、腳跟離地 1 下；和規則一樣 1 下、不一樣 1 下（第 2 下）；看不清楚姿勢的 2 下沒判斷');
    assert.equal(aiLine('squat', reps.slice(0, 2), [null, null]), '');
    // 評分、解釋跳過沒判的那幾下
    assert.equal(scoreLine('squat', [{ n: 1, similarity: 90 }, { n: 2 }], [{ ai: { label: 'good', confidence: 1, good: 1 }, rule: 'good' }, null]),
        'AI 評分（每一下 0～100 分：AI 覺得做對的把握 × 和示範動作有多像 × 夠不夠深）：90 分');
    assert.equal(scoreAverage('squat', [{ n: 1 }, { n: 2 }], [null, null]), null);
});

test('沒量到的錯 AI 不能說（12/22）：伏地挺身沒拍到屁股時不說塌腰；每一種錯都沒量到的那一下不判', () => {
    const sag = { min: 88, seconds: 1.3, similarity: 94, stalls: 0, sag: 25, pike: -25 };
    assert.equal(aiJudgeFeatures('pushup', sag).label, 'sag');
    for (const missing of [null, undefined, NaN, '25', Infinity]) {
        const j = aiJudgeFeatures('pushup', { ...sag, sag: missing });
        assert.notEqual(j.label, 'sag', String(missing));
        assert.ok(j.confidence > 0 && j.confidence <= 1 && j.good >= 0 && j.good <= 1, JSON.stringify(j));
    }
    // 運動中的一下：兩種錯都沒量到 → 不判；只數次數的也不判；那一句寫看不清楚姿勢的幾下
    const rep = (n, features) => ({ n, start: n, end: n + 1.3, min: 88, similarity: 94, stalls: 0, errors: [], features });
    const reps = [rep(1, { sag: 1, pike: -1 }), rep(2, { sag: null, pike: null }), { ...rep(3, {}), front: true, min: null }];
    const judged = judgeReps('pushup', reps);
    assert.deepEqual(judged.map(j => j && j.ai.label), ['good', null, null]);
    assert.equal(aiLine('pushup', reps, judged), PUSHUP + '做對 1 下；和規則一樣 1 下；看不清楚姿勢的 2 下沒判斷');
});
