// 「運動中」和「重播」的 AI 判斷為什麼偶爾差一點：同一串骨架，一份用完整的小數（運動中），一份用錄製檔的小數位數（重播）
// 用法：node round.mjs <專案資料夾> <跑幾次> [quant]   quant：運動中也先取到錄製檔的小數位數
import { pathToFileURL } from 'node:url';
const [root, runs = '200', quant = ''] = process.argv.slice(2);
const at = p => import(pathToFileURL(root + '/' + p).href);
const { script, rep } = await at('tests/browser/harness.mjs');
const { parseRecording, analyzeRecording } = await at('js/data/replay-core.js');
const { aiJudge } = await at('js/analysis/ai-judge.js');
const stand = (id, frames) => ({ id, depth: 0, frames });
const rock = px => (p, k, n) => (k < 25 ? { ...p, x: p.x + px / 640 * Math.sin(n / 30 * 2 * Math.PI) } : p);
const shallow = (depth, move) => [
    { id: 'squat', depth: i => depth * i / 30, frames: 31, move }, { id: 'squat', depth, frames: 15, move },
    { id: 'squat', depth: i => depth * (1 - i / 30), frames: 31, move }, stand('squat', 40)];
const SQUAT = script([stand('squat', 75), ...[1, 2, 3, 4, 5].flatMap(() => rep('squat', { hold: 15, rest: 40 })),
    ...[0.62, 0.6, 0.58].flatMap(d => shallow(d, rock(10))), stand('squat', 60)]);
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const r = (v, d) => (typeof v === 'number' ? Number(v.toFixed(d)) : v);
const cut = f => f && f.map(p => [r(p[0], 5), r(p[1], 5), r(p[2], 5), r(p[3], 3)]);
const file = frames => JSON.stringify({ format: 'ai-sport-pose', version: 1, meta: { videoWidth: 640, videoHeight: 480, workout: 'squat' }, frames });
let differ = 0, reps = 0, changed = 0; const seen = [];
for (let k = 0; k < Number(runs); k++) {
    const frames = [], late = rnd() * 33;
    let t = late;
    while (t / (1000 / 30) < SQUAT.length - 1) {
        const f = SQUAT[Math.floor(t / (1000 / 30))];
        frames.push({ t: Math.round((t - late) * 10) / 10, landmarks: f && f.map(p => [...p]) });
        t += 1000 / 30 + (rnd() - 0.5) * 12 + (rnd() < 0.03 ? 33 : 0);
    }
    const live = quant ? frames.map(f => ({ ...f, landmarks: cut(f.landmarks) })) : frames;
    const run = async list => (await analyzeRecording(parseRecording(file(list)), 640, 480, { workout: 'squat' })).reps.map(it => { const j = aiJudge('squat', it); return [j.label, Math.round(j.confidence * 100), j.score, JSON.stringify(it.features), it.sway, it.similarity, Math.round(it.min)].join(' '); });
    const a = await run(live), b = await run(frames.map(f => ({ ...f, landmarks: cut(f.landmarks) })));
    reps += b.length;
    let bad = false;
    b.forEach((x, i) => {
        if (x === a[i]) return;
        changed++;
        if (x.split(' ').slice(0, 2).join() !== (a[i] || '').split(' ').slice(0, 2).join()) { bad = true; if (seen.length < 6) seen.push(`第 ${i + 1} 下 運動中 ${a[i]} ｜ 重播 ${x}`); }
    });
    if (bad) differ++;
}
console.log(`${runs} 組、${reps} 下：數字有一點不一樣的 ${changed} 下；AI 判斷那一句不一樣的 ${differ} 組`); seen.forEach(s => console.log(' ', s));
