// EC3D 混進網站的 AI 會不會變好（12/5，先比再換）：網站的 AI 模型（js/analysis/ai-model.js）是用火柴人訓練的，
// 拿 EC3D 的真人資料一起訓練，在「訓練時沒看過的人」身上有沒有比較準、會不會學歪
// 用法（在專案資料夾）：node tools/ec3d-mix.mjs datasets/ec3d/ec3d.json [--out 報告.md]
//   JSON 用 tools/ec3d-export.py 轉（docs/ec3d.md）；約 15 秒（火柴人的資料要先算一次）
// 幾種訓練法（VARIANTS）都用三種方法測：
//   1. EC3D 真人：每次留一位當測試，那一位的資料不拿來訓練
//   2. 做出來的前傾：EC3D 沒有「上身前傾」的例子，拿做對的深蹲、弓箭步把上半身往前多轉 35°（leanSequence），
//      看 AI 抓不抓得到（真人只有「做對」時，AI 會不會學成「像真人就是做對」）
//   3. 火柴人 I、J、K：沒看過的合成受測者（tests/synthetic-sets.mjs），確定沒有變差
// 訓練 AI 模型用（tools/），網站不用
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { analyzeAll, subjectCodes } from './ec3d.mjs';
import { BODY25 as B, checkSequence } from './ec3d-convert.mjs';
import { buildDataset } from './dataset.mjs';
import { rulePrediction, score, addScores, ratio } from './evaluate.mjs';
import { datasetRows } from '../js/data/dataset.js';
import { trainModel, predictModel } from '../js/analysis/forest.js';
import { WORKOUTS } from '../js/analysis/workouts.js';
import { WORKOUT_ORDER } from '../js/data/test-report.js';

// 照我們的標準：EC3D 和我們一致的標籤 → 網站的說法
// 不用：EC3D 的「正確」棒式（屁股比站直高約 20°，照我們「肩、髖、腳踝一直線」是屁股太高）、「不夠低」（深度，不是錯誤種類）、
//   網站沒有的規則（兩腳太寬、膝蓋內夾…）
export const OURS = new Map([
    ['SQUAT', new Map([[1, 'good']])],
    ['Lunges', new Map([[1, 'good'], [6, 'knee']])],
    ['Plank', new Map([[7, 'sag'], [8, 'pike']])]
]);

// tools/ec3d.mjs 的 analyzeAll 的結果 → AI 模型的資料表（js/data/dataset.js 的格式）
// label：這一段的標記（預設照 OURS，對不上的不放）；剛好數到一下的段才放（和 tools/ec3d.mjs 一樣）
export function oursRows(results, label = r => (OURS.has(r.exercise) ? OURS.get(r.exercise).get(r.label) : undefined), tag = '') {
    const rows = [];
    for (const r of results) {
        const condition = label(r);
        if (!condition || !Array.isArray(r.items) || r.items.length !== 1) continue;
        const info = { subject: r.subject, workout: r.workout, condition, name: '' };
        rows.push(...datasetRows(info, r.items, { file: ['ec3d', r.subject, r.exercise, r.label, r.rep, tag].join('_') }));
    }
    return rows;
}

// 做出「故意前傾」的真人：每一格把上半身（頭、脖子、肩、手）繞髖部中心往前多轉 deg 度，腿不動
// 作者的座標：y 往前、z 往上（tools/ec3d-convert.mjs）；之後照樣用 restore 找回地板，量到的前傾就多 deg 度（測試核對）
export const UPPER = [B.nose, B.neck, B.rSh, B.rEl, B.rWr, B.lSh, B.lEl, B.lWr, B.rEye, B.lEye, B.rEar, B.lEar];
export function leanSequence(seq, deg) {
    const th = deg * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    return {
        ...seq,
        frames: seq.frames.map(f => f.map((p, j) => {
            if (!UPPER.includes(j)) return p;
            const h = f[B.mHip];
            const y = p[1] - h[1], z = p[2] - h[2];
            return [p[0], h[1] + c * y + s * z, h[2] - s * y + c * z];
        }))
    };
}

// 幾種訓練法：rows(動作, 火柴人的資料表, EC3D 拿來訓練的資料表) → 這個動作的訓練資料
const of = (rows, w) => rows.filter(r => r.workout === w);
export const VARIANTS = [
    { id: 'synthetic', name: '只有火柴人（網站現在的）', rows: (w, syn) => of(syn, w) },
    { id: 'mix', name: '火柴人＋EC3D 混在一起', rows: (w, syn, real) => of(syn, w).concat(of(real, w)) },
    {
        id: 'realFirst', name: '有真人例子的種類只用真人，其他用火柴人',
        rows: (w, syn, real) => {
            const r = of(real, w);
            const has = new Set(r.map(x => x.condition));
            return of(syn, w).filter(x => !has.has(x.condition)).concat(r);
        }
    },
    { id: 'realOnly', name: '只用 EC3D', rows: (w, syn, real) => of(real, w) }
];

// 一種訓練法、一份訓練資料、一份測試資料 → 每個動作的成績 { workout: { ai, rules } }（evaluate.mjs 的 score）
// 這個動作訓練資料一下都沒有時不算（AI 沒得學）
function trial(variant, syn, real, test) {
    const out = {};
    for (const w of WORKOUT_ORDER) {
        const tr = variant.rows(w, syn, real), te = of(test, w);
        if (!tr.length || !te.length) continue;
        const model = trainModel(w, tr);
        out[w] = { ai: score(te, te.map(r => predictModel(model, r.features).label)), rules: score(te, te.map(rulePrediction)) };
    }
    return out;
}
const merge = (into, part) => {
    for (const [w, s] of Object.entries(part)) {
        const t = into[w] || (into[w] = { ai: [], rules: [] });
        t.ai.push(s.ai);
        t.rules.push(s.rules);
    }
    return into;
};
const total = parts => Object.fromEntries(Object.entries(parts).map(([w, t]) => [w, { ai: addScores(t.ai), rules: addScores(t.rules) }]));

// 比：synTrain（火柴人訓練）、synTest（沒看過的火柴人）、real（EC3D 照我們的標準）、lean（做出來的前傾，condition 'lean'）
// → [{ variant, real: { workout: { ai, rules } }, lean: { workout: { ai, rules } }, synthetic: { workout: { ai, rules } } }]
export function compareMix({ synTrain, synTest, real, lean = [] }) {
    const subjects = [...new Set(real.map(r => r.subject))].sort();
    return VARIANTS.map(variant => {
        const onReal = {}, onLean = {};
        for (const s of subjects) {
            const train = real.filter(r => r.subject !== s);
            merge(onReal, trial(variant, synTrain, train, real.filter(r => r.subject === s)));
            merge(onLean, trial(variant, synTrain, train, lean.filter(r => r.subject === s)));
        }
        return { variant, real: total(onReal), lean: total(onLean), synthetic: total(merge({}, trial(variant, synTrain, real, synTest))) };
    });
}

// ---------- 報告（Markdown） ----------
const cell = s => (s && s.n ? ratio(s.kind, s.n) : '—');
export function mixLines(results) {
    const name = w => WORKOUTS[w].name;
    const lines = ['# EC3D 混進網站的 AI 會不會變好', '',
        '猜對種類的比例；真人、做出來的前傾都是每次留一位、拿訓練時沒看過的人測；火柴人是沒看過的 I、J、K。', '',
        '| 訓練法 | 真人：深蹲（做對） | 真人：弓箭步 | 真人：棒式（塌腰、屁股太高） | 做出來的前傾：深蹲 | 做出來的前傾：弓箭步 | 火柴人 I、J、K（全部） |',
        '|---|---|---|---|---|---|---|'];
    for (const r of results) {
        const syn = addScores(Object.values(r.synthetic).map(t => t.ai));
        lines.push('| ' + r.variant.name + ' | ' + cell(r.real.squat && r.real.squat.ai) + ' | ' + cell(r.real.lunge && r.real.lunge.ai)
            + ' | ' + cell(r.real.plank && r.real.plank.ai) + ' | ' + cell(r.lean.squat && r.lean.squat.ai) + ' | ' + cell(r.lean.lunge && r.lean.lunge.ai)
            + ' | ' + cell(syn) + ' |');
    }
    const ref = results[0];
    const rules = w => cell(ref.real[w] && ref.real[w].rules);
    lines.push('| 規則（不用訓練） | ' + rules('squat') + ' | ' + rules('lunge') + ' | ' + rules('plank') + ' | ' + cell(ref.lean.squat && ref.lean.squat.rules)
        + ' | ' + cell(ref.lean.lunge && ref.lean.lunge.rules) + ' | ' + cell(addScores(Object.values(ref.synthetic).map(t => t.rules))) + ' |');
    lines.push('', '每個動作火柴人 I、J、K 的成績：', '');
    for (const r of results) {
        lines.push('- ' + r.variant.name + '：' + Object.entries(r.synthetic).map(([w, t]) => name(w) + ' ' + cell(t.ai)).join('、'));
    }
    return lines;
}

async function main(args) {
    let out = null;
    const paths = [];
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out') out = args[++i];
        else paths.push(args[i]);
    }
    if (paths.length !== 1 || out === undefined) {
        console.error('用法：node tools/ec3d-mix.mjs datasets/ec3d/ec3d.json [--out 報告.md]（JSON 用 tools/ec3d-export.py 轉，見 docs/ec3d.md）');
        process.exitCode = 1;
        return;
    }
    let data;
    try {
        data = JSON.parse(await readFile(paths[0], 'utf8'));
    } catch (err) {
        console.error('讀不到 ' + paths[0] + '：' + (err instanceof SyntaxError ? '不是 JSON' : err.message));
        process.exitCode = 1;
        return;
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.sequences)) {
        console.error('不是 tools/ec3d-export.py 轉的檔案（沒有 sequences）');
        process.exitCode = 1;
        return;
    }
    const { syntheticSubject } = await import('../tests/synthetic-sets.mjs');
    const synTrain = (await buildDataset(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].flatMap(s => syntheticSubject(s)))).rows;
    const synTest = (await buildDataset(['I', 'J', 'K'].flatMap(s => syntheticSubject(s)))).rows;
    // 受測者的代號用整份算：做出來的前傾只用一部分的段，同一個人的代號要一樣（每次留一位時，那一位的兩種資料都不拿來訓練）
    const codes = subjectCodes(data.sequences.filter(s => checkSequence(s) === null));
    const real = oursRows((await analyzeAll(data.sequences, { codes })).results);
    // 做出來的前傾：做對的深蹲、弓箭步，上半身多轉 35°（12/5 規則量到的前傾：弓箭步 33～51°、深蹲 38～73°）
    const goods = data.sequences.filter(s => s && (s.exercise === 'SQUAT' || s.exercise === 'Lunges') && s.label === 1);
    const lean = oursRows((await analyzeAll(goods.map(s => leanSequence(s, 35)), { codes })).results, () => 'lean', 'lean');
    const text = mixLines(compareMix({ synTrain, synTest, real, lean })).join('\n') + '\n';
    if (out) {
        await writeFile(out, text);
        console.log('報告存到 ' + out);
    } else {
        process.stdout.write(text);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
