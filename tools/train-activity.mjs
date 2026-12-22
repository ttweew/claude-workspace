// AI 自動辨識動作（11/8）：訓練「看最近 3 秒的骨架，猜在做哪個動作」的模型（命令列）
// 用法（在專案資料夾）：
//   node tools/train-activity.mjs --synthetic A,B,C,D,E,F,G,H --test I,J,K --real tools/data/activity-rows.json
//       火柴人（tests/synthetic-sets.mjs）＋真人和模擬的人（tools/real-activity.mjs 存的資料表）訓練，火柴人 I、J、K 當測試：每一種各猜對幾段
//   … --folds 再把真人分四份輪流考：每一份的人都沒拿來訓練，看沒看過的人猜得準不準（約 1 分鐘）
//   … --module js/analysis/activity-model.js 再存成網站用的模型（js/analysis/activity.js 讀）
// 火柴人的資料：每位受測者四個動作的每一組（做對＋每種錯誤），加上站著、手撐的棒式各撐一段（syntheticHold：組裡站著的時間太短）
// 每 0.5 秒取一段（最近 3 秒，和網站用同一個 ActivityMeter 取），標記是這一段每一格都在做的（一段裡換了動作的不用）
// 訓練和測試照人分：同一個人的每一段很像，兩邊都有等於先看過考題（和 tools/split.mjs 同一個道理）
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseRecording } from '../js/data/replay-core.js';
import { PosePipeline } from '../js/skeleton/pipeline.js';
import { ActivityMeter, ACTIVITIES, ACTIVITY_FEATURES, ACTIVITY_NAMES, WINDOW_MS, guessActivity } from '../js/analysis/activity.js';
import { trainClassifier } from '../js/analysis/forest.js';
import { readRowsTable } from './real-activity.mjs';

// 一份合成的錄製檔（{ text, activity（每一格在做什麼） }）→ 每 0.5 秒一段 [{ features, label }]
export function windowsOf(set) {
    const parsed = parseRecording(set.text);
    const width = parsed.meta.videoWidth || 640, height = parsed.meta.videoHeight || 480;
    const pipeline = new PosePipeline(), meter = new ActivityMeter(null);
    const recent = [];   // 最近 3 秒每一格的標記（和 ActivityMeter 裡的 samples 同樣的取法）
    const out = [];
    parsed.frames.forEach((f, i) => {
        recent.push({ t: f.t, label: set.activity[i] ?? null });
        while (recent.length > 1 && f.t - recent[0].t > WINDOW_MS) recent.shift();
        const features = meter.features(pipeline.process(f.raw, f.t, width, height), f.t);
        if (!features) return;
        const label = recent[0].label;
        if (label && recent.every(x => x.label === label)) out.push({ features, label });
    });
    return out;
}

// 一位受測者的全部資料：四個動作的每一組＋撐著不動的三段（站著、弓箭步的站姿、手撐的棒式）
export async function subjectWindows(subject) {
    const { syntheticSubject, syntheticHold } = await import('../tests/synthetic-sets.mjs');
    const sets = [...syntheticSubject(subject), syntheticHold(subject, 'squat', 'stand'), syntheticHold(subject, 'lunge', 'stand'),
        syntheticHold(subject, 'pushup', 'plank')];
    return sets.flatMap(set => windowsOf(set).map(w => ({ ...w, subject })));
}

// 樹的大小（12/23）：葉子至少 12 段（一段接一段很像，太小會背下來）、最多 10 層、40 棵；
//   深 12 層、葉子 8 沒看過的人一樣準，檔案大五成；深 9 層、葉子 20 差一點點
export const TREE = { trees: 40, depth: 10, leaf: 12 };
export const trainActivity = (rows, options = {}) => trainClassifier('activity', ACTIVITY_FEATURES, ACTIVITIES, rows, { ...TREE, ...options });
// 資料表的列（tools/real-activity.mjs）→ 訓練用的列
export const realRowsOf = rows => rows.map(r => ({ features: r.x, label: r.l, subject: r.s }));

// 真人分四份，每一份輪流當考題。MM-Fit 的第 0 份是作者留著「沒看過的人」考的那 5 段錄影；
//   其他三份作者沒寫每一段是誰，同一個人可能在別份也有，會比真的沒看過的人好猜一點
export const FOLDS = [['m00', 'm05', 'm12', 'm13', 'm20'], ['m01', 'm02', 'm03', 'm04'], ['m06', 'm07', 'm08', 'm09', 'm10', 'm11'], ['m14', 'm15', 'm16', 'm17', 'm18', 'm19']];
export const foldOf = who => (who[0] === 'm' ? FOLDS.findIndex(f => f.includes(who)) : who[0] === 's' ? Number(who.slice(1)) % FOLDS.length : -1);
// 回傳 { set, rest }：真人在做動作的、在休息的，各猜對幾段（scoreActivity 的樣子）
export function foldScores(synthetic, real, options = {}) {
    const out = { set: [], rest: [] };
    for (let k = 0; k < FOLDS.length; k++) {
        const model = trainActivity([...synthetic, ...realRowsOf(real.filter(r => foldOf(r.s) !== k))], options);
        for (const r of real) if (foldOf(r.s) === k && out[r.k]) out[r.k].push({ features: r.x, label: r.l, model });
    }
    return Object.fromEntries(Object.entries(out).map(([kind, rows]) => [kind, scoreActivity(null, rows)]));
}

// 測試：每一種各猜對幾段 → { total: { n, hit }, by: { label: { n, hit, as: { 猜成的: 幾段 } } } }
export function scoreActivity(model, rows) {
    const by = Object.fromEntries(ACTIVITIES.map(a => [a, { n: 0, hit: 0, as: {} }]));
    let n = 0, hit = 0;
    for (const r of rows) {
        const g = guessActivity(r.features, r.model || model);
        const b = by[r.label];
        b.n++;
        n++;
        if (g && g.label === r.label) {
            b.hit++;
            hit++;
        } else {
            const as = g ? g.label : 'none';
            b.as[as] = (b.as[as] || 0) + 1;
        }
    }
    return { total: { n, hit }, by };
}

// 沒有全對就不寫 100%
const pct = (a, b) => (!b ? 0 : a === b ? 100 : Math.min(99, Math.round(a / b * 100))) + '%';
export function scoreLines(score) {
    const lines = ['猜對 ' + score.total.hit + '／' + score.total.n + ' 段（' + pct(score.total.hit, score.total.n) + '）'];
    for (const a of ACTIVITIES) {
        const b = score.by[a];
        if (!b.n) continue;
        const wrong = Object.entries(b.as).map(([k, v]) => (ACTIVITY_NAMES[k] || '猜不出來') + ' ' + v).join('、');
        lines.push('  ' + ACTIVITY_NAMES[a] + '：' + b.hit + '／' + b.n + (wrong ? '（猜成 ' + wrong + '）' : ''));
    }
    return lines;
}

// 網站用的模型檔（JS 模組）：開頭寫怎麼產生的、測試的成績
export function moduleText(file, command, testLine) {
    return '// AI 自動辨識動作的模型（自動產生，不要手改；js/analysis/activity.js 用）：' + command + '\n'
        + (file.real ? '// 用公開資料的真人（MM-Fit、Mendeley，都是 CC BY 4.0）、模擬的人、火柴人訓練；出處、怎麼做、多準見 docs/activity.md\n'
            : '// 用合成資料（示範動畫的火柴人，不是真人）訓練的示範模型：真人的錄製檔來了要重新訓練\n')
        + '// 火柴人受測者：' + file.subjects.join('、') + '；' + testLine + '\n'
        + 'export default ' + JSON.stringify(file) + ';\n';
}

async function main(args) {
    let synthetic = null, test = [], moduleOut = null, realPath = null, folds = false;
    const codes = text => String(text || '').split(',').map(c => c.trim()).filter(Boolean);
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--synthetic') synthetic = codes(args[++i]);
        else if (args[i] === '--test') test = codes(args[++i]);
        else if (args[i] === '--module') moduleOut = args[++i];
        else if (args[i] === '--real') realPath = args[++i];
        else if (args[i] === '--folds') folds = true;
    }
    if (!synthetic || !synthetic.length || !test.length || test.some(c => synthetic.includes(c)) || (folds && !realPath)) {
        console.error('用法：node tools/train-activity.mjs --synthetic A,B,C,D,E,F,G,H --test I,J,K [--real tools/data/activity-rows.json [--folds]] [--module js/analysis/activity-model.js]（測試的受測者不能也在訓練裡）');
        process.exitCode = 1;
        return;
    }
    const train = (await Promise.all(synthetic.map(subjectWindows))).flat();
    const testRows = (await Promise.all(test.map(subjectWindows))).flat();
    const real = realPath ? readRowsTable(await readFile(realPath, 'utf8')) : [];
    console.log('訓練 ' + (train.length + real.length) + ' 段（火柴人 ' + synthetic.join('、') + ' ' + train.length + ' 段' + (real.length ? '、資料表 ' + real.length + ' 段' : '') + '）、測試 ' + testRows.length + ' 段（火柴人 ' + test.join('、') + '）');
    if (folds) {
        const s = foldScores(train, real);
        console.log('沒看過的真人（四份輪流考），在做動作：' + scoreLines(s.set).join('\n') + '\n在休息：' + scoreLines(s.rest).join('\n'));
    }
    const model = trainActivity([...train, ...realRowsOf(real)]);
    const score = scoreActivity(model, testRows);
    console.log('火柴人 ' + test.join('、') + '：' + scoreLines(score).join('\n'));
    if (moduleOut) {
        const file = { ...model, synthetic: true, ...(real.length ? { real: realCount(real) } : {}), subjects: synthetic };
        const command = 'node tools/train-activity.mjs ' + args.filter(a => a !== '--folds').join(' ');
        await writeFile(moduleOut, moduleText(file, command, '沒看過的火柴人 ' + test.join('、') + ' 猜對 ' + score.total.hit + '／' + score.total.n + ' 段（' + pct(score.total.hit, score.total.n) + '）'));
        console.log('網站用的模型存到 ' + moduleOut);
    }
}

// 用了幾段真人錄影、幾位（畫面上寫出來）：MM-Fit 沒寫每一段是誰，照錄影算
export const realCount = real => ({ people: new Set(real.filter(r => r.s[0] === 's').map(r => r.s)).size, sessions: new Set(real.filter(r => r.s[0] === 'm').map(r => r.s)).size });

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
