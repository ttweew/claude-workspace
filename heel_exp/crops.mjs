// 報腳跟離地的每一下：站直時、報得最高時，腳附近的畫面並排（紅點：站直時的腳跟；黃點：當下 AI 說的腳跟）。node crops.mjs <list.json> <影片資料夾> <輸出資料夾> <good|bad>
import { readFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const [, , L, V, OUT, Q] = process.argv; const reps = JSON.parse(readFileSync(L)).filter(r => r.errors.includes('heel') && r.clip.includes('_' + Q + '_'));
const names = [];
for (const r of reps) {
    const top = r.frames.reduce((a, b) => (b.up > a.up ? b : a)), s = top.shank, cw = Math.round(2.2 * s), ch = Math.round(1.25 * s), x0 = Math.max(0, Math.min(r.w - cw, Math.round(top.bx - 1.1 * s))), y0 = Math.max(0, Math.min(r.h - ch, Math.round(top.by - 0.9 * s)));
    const one = (t, pts, name, label) => { const n = Math.round(t / 1000 * 15), k = 260 / cw; const draw = pts.map(([x, y, c]) => `drawbox=x=${Math.round((x - x0) * k) - 3}:y=${Math.round((y - y0) * k) - 3}:w=6:h=6:color=${c}:t=fill`).join(',');
        execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(Math.max(0, n / 15 - 0.001)), '-i', `${V}/${r.clip}.mp4`, '-frames:v', '1', '-vf', `crop=${cw}:${ch}:${x0}:${y0},scale=260:-2,${draw}`, name]); };
    const base = `${OUT}/${r.clip.replace('subject_0', 's')}_${r.n}`;
    one(top.bt, [[top.bx, top.by, 'red']], base + '_a.png'); one(top.t, [[top.bx, top.by, 'red'], [top.x, top.y, 'yellow']], base + '_b.png'); names.push([base, r, top]);
}
for (const [b, r, top] of names) execFileSync('convert', [b + '_a.png', b + '_b.png', '+append', '-gravity', 'south', '-background', 'white', '-splice', '0x18', '-pointsize', '14', '-annotate', '+0+1', `${r.clip.replace('subject_0', 's').replace('_squat', '')} #${r.n} up ${Math.round(top.up * 100)}% knee ${top.knee}`, b + '_p.png']);
execFileSync('montage', [...names.map(n => n[0] + '_p.png'), '-tile', '3x', '-geometry', '+6+6', `${OUT}/sheet_${Q}.png`], { stdio: ['ignore', 'ignore', 'pipe'] }); console.log(names.length);
