// 模擬的人打開 AI 全自動，從按開始走到按結束：會不會自己開始數、數到幾下、走路時會不會認錯。node sim_auto.mjs <專案>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), P = await imp('tests/person.mjs');
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { AutoSegmenter } = await imp('js/analysis/auto-segments.js');
const { readFileSync } = await import('node:fs'), { ActivityMeter } = await imp('js/analysis/activity.js'), MODEL = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : null;
const N = { squat: '深蹲', lunge: '弓箭步', pushup: '伏地挺身', plank: '棒式' }; let seed = 9000, rs = 7; const rnd = () => (rs = (rs * 48271) % 2147483647) / 2147483647, FPS = +(process.env.FPS || 30), ONLY = process.env.ONLY;
const thin = r => { if (FPS >= 30) return r; let next = -1; r.frames = r.frames.filter(f => { if (f.t < next) return false; next = f.t + 1000 / FPS * (0.7 + 0.6 * rnd()) - 5; return true; }); return r; };
for (const w of ONLY ? ONLY.split(',') : ['squat', 'lunge', 'pushup', 'plank']) { const r = { n: 0, right: 0, exact: 0, extra: 0, as: {}, bad: [] };
    for (const [name, cam] of Object.entries(P.PHONES)) for (const d of [2.3, 3.2]) for (const yaw of [0, 15, 45, 75, 90, 180, 200, 315]) {
        const rec = parseRecording(JSON.stringify(thin(P.film(P.session(w, { d, yaw, n: w === 'plank' ? 1 : 6 }), cam, { seed: seed++, workout: 'free' })))), pipe = new PosePipeline(), seg = new AutoSegmenter(); if (MODEL) seg.meter = new ActivityMeter(MODEL);
        for (const f of rec.frames) seg.update(pipe.process(f.raw, f.t, P.FRAME.w, P.FRAME.h), f.t);
        const parts = seg.done(), mine = parts.filter(s => s.workout === w), got = w === 'plank' ? mine.length : mine.reduce((a, s) => a + s.items.length, 0), other = parts.filter(s => s.workout !== w && s.workout !== 'plank').reduce((a, s) => a + s.items.length, 0);
        r.n++; r.right += got > 0; r.exact += got === (w === 'plank' ? 1 : 6); r.extra += other; if (got === 0) r.bad.push(name + d + '/' + yaw + ':' + parts.map(s => s.workout + s.items.length).join('+'));
    }
    console.log(N[w], '自己開始數', r.right + '／' + r.n, '次數全對', r.exact, '算到別的動作', r.extra, '下', r.bad.slice(0, 8).join(' '));
}
