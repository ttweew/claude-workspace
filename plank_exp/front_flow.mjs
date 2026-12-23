// 整套走一遍（按開始→走過去→撐棒式 12 秒→走回來）：每一種擺法算到幾秒、唸了什麼。node front_flow.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), S = await imp('tests/person.mjs');
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { WorkoutTracker } = await imp('js/analysis/tracker.js');
const { framingAdvice, FramingHint, hintCategory, LEGS_BLOCKED, NO_PERSON, readyHint } = await imp('js/analysis/framing.js'), { FramingSound } = await imp('js/ui/sound.js'), { framingWords } = await imp('js/ui/speech-plan.js');
const fps = +(process.argv[3] || 15); let ok = 0, n = 0;
for (const yaw of [0, 30, 45, 60, 75, 90, 270, 315]) for (const [cn, cam] of Object.entries(S.PHONES)) { const row = []; for (const d of [2.3, 3.2]) {
    const { frames } = parseRecording(JSON.stringify(S.film(S.session('plank', { d, yaw, n: 1 }), cam, { workout: 'plank', fps }))), pipe = new PosePipeline(), t = new WorkoutTracker('plank'), framing = new FramingHint(), said = [];
    const sound = new FramingSound((name, text) => said.push(framingWords(name, text, true)));
    for (const f of frames) { const pose = pipe.process(f.raw, f.t, S.FRAME.w, S.FRAME.h), { count } = t.update(pose, f.t); const hint = readyHint(framing.update(pose ? framingAdvice(pose.landmarks, S.FRAME.w / S.FRAME.h) : NO_PERSON, f.t), t.counter.posed === true);
        const told = count.prompt && hint.kind === 'ok' ? { text: count.prompt, kind: count.promptKind } : hint, down = !pose || t.counter.posed === true || t.counter.config.position(pose) === null, started = t.items.length > 0 || t.counter.best >= 3;
        sound.update(hintCategory(told.text, told.kind, hint.kind !== 'ok' ? null : down ? 'down' : 'up'), told.text, f.t, started); }
    n++; const good = t.items.length === 1 && t.items[0].seconds >= 11 && t.items[0].seconds <= 14.5; ok += good; row.push((good ? '' : '✗') + (t.items.map(h => h.seconds.toFixed(1) + (h.front ? '面對' : '') + (h.errors.length ? '報' + h.errors : '')).join('+') || '沒有') + '｜' + said.join('、')); }
    console.log(String(yaw).padStart(3), cn, row.join('  ║  ')); }
console.log('對的', ok, '／', n);
