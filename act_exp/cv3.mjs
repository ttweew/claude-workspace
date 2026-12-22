// 四份輪流考（每一份的人都沒拿來訓練）：node cv2.mjs <專案> <資料夾> <第幾份 0-3> <特徵 old|new|all> <深度> <葉子> <輸出> [holds]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, writeFileSync } from 'node:fs';
const [, , W, DIR, FOLD, SET, DEPTH, LEAF, OUT, HOLDS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), K = +FOLD;
const { trainClassifier, predictModel } = await imp('js/analysis/forest.js'), { ACTIVITY_FEATURES: OLD, ACTIVITIES } = await imp('js/analysis/activity.js');
const EXTRA = ['hipMove2', 'shoulderMove2', 'handsMove', 'kneeRange2', 'elbowRange2', 'hipRange2', 'legs', 'legsMin', 'kneeGap', 'kneeGapMid', 'ankleGap', 'hands', 'handsMin', 'kneeTurn', 'ankleTurn', 'step', 'hipDiffMax', 'kneeDiffMax'];
const TURN = ['tilt', 'tiltRange', 'knee', 'hip', 'elbow', 'kneeRange2', 'elbowRange2', 'hipDiff', 'hipDiffMax', 'spread', 'hipMove2', 'shoulderMove2', 'handsMove', 'legs', 'legsMin', 'kneeGap', 'kneeTurn', 'ankleTurn', 'step', 'hands'];
const MIN = ['tilt', 'tiltRange', 'knee', 'hip', 'elbow', 'kneeRange2', 'elbowRange2', 'hipDiff', 'spread', 'hipMove2', 'shoulderMove2', 'handsMove', 'legs', 'legsMin', 'kneeGap', 'ankleGap', 'hands'];
const NEW = ['tilt', 'tiltRange', 'knee', 'hip', 'elbow', 'kneeDiff', 'hipDiff', 'spread', ...EXTRA];
const FEATS = SET === 'old' ? OLD : SET === 'new' ? NEW : SET === 'min' ? MIN : SET === 'turn' ? TURN : [...OLD, ...EXTRA];
const R = []; for (let i = 0; i < 4; i++) R.push(...JSON.parse(readFileSync(DIR + '/x_' + i + '.json', 'utf8')));
const H = []; if (HOLDS) for (let i = 0; i < 4; i++) H.push(...JSON.parse(readFileSync(DIR + '/e_' + i + '.json', 'utf8')));
const MM = [['w00', 'w05', 'w12', 'w13', 'w20'], ['w01', 'w02', 'w03', 'w04'], ['w06', 'w07', 'w08', 'w09', 'w10', 'w11'], ['w14', 'w15', 'w16', 'w17', 'w18', 'w19']];
export const foldOf = r => (r.src === 'mmfit' || r.src === 'rest' ? MM.findIndex(f => f.includes(r.who)) : r.src === 'mendeley' ? +r.who.slice(1) % 4 : -1);
const real = r => ['mmfit', 'rest', 'mendeley'].includes(r.src);
const labelOf = (r, x) => (r.src === 'fire' || r.src === 'sim' ? x.m : r.src === 'rest' ? (x.t - 3 >= r.span[0] + 2 && x.t <= r.span[1] - 4 ? 'stand' : null) : r.label);
const take = (r, step) => r.rows.filter((x, i) => x.x && x.in && i % step === 0).map(x => ({ features: x.x, label: labelOf(r, x) })).filter(x => x.label);
const train = R.flatMap(r => (real(r) ? (foldOf(r) !== K ? take(r, 3) : []) : r.src === 'fire' ? ('ABCDEFGH'.includes(r.who) ? take(r, 1) : []) : r.src === 'sim' ? take(r, 2) : []));
train.push(...H.filter(h => h.src === 'sim2' || foldOf(h) !== K).flatMap(h => h.rows.map(x => ({ features: x, label: h.label }))));
const c = {}; for (const r of train) c[r.label] = (c[r.label] || 0) + 1;
const t0 = Date.now(), model = trainClassifier('activity', FEATS, ACTIVITIES, train, { depth: +DEPTH, leaf: +LEAF, trees: +(process.env.TREES || 60) });
console.log('fold', K, SET, 'depth', DEPTH, 'leaf', LEAF, 'train', train.length, JSON.stringify(c), ((Date.now() - t0) / 1000).toFixed(0) + 's', (JSON.stringify(model).length / 1024).toFixed(0) + ' KB');
const out = [];
for (const r of R) {
    const mine = real(r) ? foldOf(r) === K : K === 0 && (r.src === 'ec3d' || r.src === 'alex' || (r.src === 'fire' && 'IJK'.includes(r.who)) || r.src === 'sim'); if (!mine) continue;
    out.push({ ...r, rows: r.rows.map(x => { if (!x.x) return { ...x, x: undefined, g: null, c: null }; const p = predictModel(model, x.x); return { t: x.t, in: x.in, m: x.m, g: p.label, c: Math.max(...p.probs), tilt: x.x.tilt }; }) });
}
writeFileSync(OUT, JSON.stringify(out));
