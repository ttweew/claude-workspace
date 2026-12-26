// 側面拍分腿蹲時，左右腳多久認反一次、一次多久。node flips.mjs <專案>（只看單數的人）
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync, existsSync } from 'node:fs';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', D = S + '/datasets/rehab24', [, , W] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href);
const { parseRecording } = await imp('js/data/replay-core.js'), { P } = await imp('js/skeleton/landmarks.js'), { PosePipeline } = await imp('js/skeleton/pipeline.js');
for (const s of JSON.parse(readFileSync(D + '/sets.json', 'utf8')).filter(s => s.exercise === 5 && s.person % 2 && s.view !== 'front' && existsSync(D + '/rec/' + s.name + '.json'))) {
  const p = parseRecording(readFileSync(D + '/rec/' + s.name + '.json', 'utf8')), w = p.meta.videoWidth, h = p.meta.videoHeight, pipe = new PosePipeline(), sg = [], kn = [], hp = [];
  for (const f of p.frames) { const t = f.t / 1000, r = pipe.process(f.raw, f.t, w, h); if (!r || !s.reps.some(q => t >= (q.first - s.from) / 30 && t <= (q.last - s.from) / 30)) continue; const L = r.landmarks, d = (a, b) => (L[a].x - L[b].x) * w / h; sg.push(d(P.LEFT_ANKLE, P.RIGHT_ANKLE)); kn.push(d(P.LEFT_KNEE, P.RIGHT_KNEE)); hp.push(d(P.LEFT_HIP, P.RIGHT_HIP)); }
  // 左右腳輪流：每一下前後腳可能換邊，所以看一下裡面有沒有翻
  const sign = v => (v > 0 ? 1 : -1), flips = sg.filter((v, i) => i && sign(v) !== sign(sg[i - 1])).length, runs = []; let n = 1; for (let i = 1; i < sg.length; i++) if (sign(sg[i]) === sign(sg[i - 1])) n++; else { runs.push(n / 30); n = 1; } runs.push(n / 30); runs.sort((a, b) => a - b);
  const same = sg.filter((v, i) => sign(v) === sign(kn[i])).length / sg.length;
  console.log('人' + s.person, s.view, s.name, (sg.length / 30).toFixed(0) + ' 秒', '翻', flips, '次＝每 10 秒', (flips / sg.length * 300).toFixed(1), '一段中位', runs[runs.length >> 1].toFixed(2), '最短', runs[0].toFixed(2), '最長', runs.at(-1).toFixed(1), '膝和踝同方向', Math.round(same * 100) + '%');
}
