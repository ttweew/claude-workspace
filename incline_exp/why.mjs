// 斜不斜的每一個條件，哪一個沒過（撐桌子、側面）。node why.mjs <專案> <odd|even|all> [side|front|half]
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24', [, , W, WHO, VIEW = 'side'] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js'), { P } = await imp('js/skeleton/landmarks.js'), { INCLINE } = await imp('js/analysis/incline.js');
const ok = q => !!q && Number.isFinite(q.x) && q.visibility >= 0.5, q = (v, p) => { v = v.filter(Number.isFinite).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : NaN; };
for (const s of JSON.parse(readFileSync(D + '/sets.json', 'utf8')).filter(s => s.exercise === 3 && s.view === VIEW && (WHO === 'all' || (s.person % 2 ? 'odd' : 'even') === WHO) && existsSync(D + '/rec/' + s.name + '.json'))) {
  const p = parseRecording(readFileSync(D + '/rec/' + s.name + '.json', 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, a = w / h, pipe = new PosePipeline(); let n = 0; const no = { 看不到: 0, 不夠斜: 0, 屁股: 0, 膝蓋: 0, 手: 0 }, all = { tilt: [], hip: [], knee: [], hand: [] };
  for (const f of p.frames) { const t = f.t / 1000; if (!s.reps.some(r => t >= (r.first - s.from) / 30 && t <= (r.last - s.from) / 30)) continue; const pose = pipe.process(f.raw, f.t, w, h); if (!pose) continue; n++; const L = pose.landmarks;
    const seen = part => [L[P['LEFT_' + part]], L[P['RIGHT_' + part]]].filter(ok).map(q => ({ x: q.x * a, y: q.y })), mid = part => { const v = seen(part); return v.length ? { x: v.reduce((s, q) => s + q.x, 0) / v.length, y: v.reduce((s, q) => s + q.y, 0) / v.length } : null; };
    const sh = mid('SHOULDER'), hi = mid('HIP'), kn = mid('KNEE'), wr = mid('WRIST'), lines = sh ? seen('ANKLE').map(foot => ({ foot, dx: sh.x - foot.x, dy: foot.y - sh.y })).filter(v => v.dy > 0) : [];
    if (!sh || !hi || !kn || !wr || !lines.length) { no.看不到++; continue; }
    const { foot, dx, dy } = lines.reduce((a, b) => (Math.abs(b.dx) / b.dy < Math.abs(a.dx) / a.dy ? b : a)), long = Math.hypot(dx, dy), off = q => Math.abs((q.x - foot.x) * dy + (q.y - foot.y) * dx) / long / long;
    const tilt = Math.atan2(Math.abs(dx), dy) * 180 / Math.PI, hip = off(hi), knee = off(kn), hand = (wr.y - sh.y) / long; all.tilt.push(tilt); all.hip.push(hip); all.knee.push(knee); all.hand.push(hand);
    if (tilt < INCLINE.TILT) no.不夠斜++; if (hip > INCLINE.HIP) no.屁股++; if (knee > INCLINE.KNEE) no.膝蓋++; if (hand < INCLINE.HAND) no.手++; }
  console.log('人' + s.person, s.name, n, '格', Object.entries(no).map(([k, v]) => k + ' ' + Math.round(v / n * 100) + '%').join('、'), '｜', Object.entries(all).map(([k, v]) => k + ' ' + [0.05, 0.25, 0.5, 0.75, 0.95].map(z => q(v, z).toFixed(k === 'tilt' ? 0 : 2)).join('/')).join('  '));
}
