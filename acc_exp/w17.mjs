// w17、w05 伏地挺身：每一下塌腰量到幾度、最塌的是第幾秒（剪出來的影片裡）
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad', R = S + '/wt_jan';
import { readFile, readdir } from 'node:fs/promises';
const { parseRecording } = await import(R + '/js/data/replay-core.js');
const { PosePipeline } = await import(R + '/js/skeleton/pipeline.js');
const F = await import(R + '/js/analysis/form.js');
for (const n of (await readdir(S + '/datasets/mmfit/rec')).filter(x => /^w(17|05|12)_pushups_\d+_A\.json$/.test(x))) {
    const rec = parseRecording(await readFile(S + '/datasets/mmfit/rec/' + n, 'utf8')), pipe = new PosePipeline(), rows = [];
    const W = rec.meta.videoWidth, H = rec.meta.videoHeight;
    for (const f of rec.frames) { const p = pipe.process(f.raw, f.t, W, H); if (!p) continue; const m = F.measure(p, 0); if (m && Number.isFinite(m.sag)) rows.push([f.t / 1000, F.bendDegrees(m.sag), p.view.view, p.view.ratio]); }
    const s = rows.map(r => r[1]).sort((a, b) => a - b), top = [...rows].sort((a, b) => b[1] - a[1])[0];
    console.log(n, '格', rows.length, W + 'x' + H, '中間', s[s.length >> 1]?.toFixed(1), '九成', s[Math.floor(s.length * .9)]?.toFixed(1), '最塌', top && top.map(x => typeof x === 'number' ? x.toFixed(2) : x).join(' '));
}
