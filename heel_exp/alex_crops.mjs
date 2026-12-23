// ALEX 影格：站直（第 1 張）和 AI 說腳跟最高的那一張，腳附近並排。node alex_crops.mjs <alexgym> <影格> <輸出.png> <video#idx…>
import { readFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { join } from 'node:path';
const [, , DIR, FR, OUT, ...ids] = process.argv, labels = JSON.parse(readFileSync(join(DIR, 'squat_labels.json'))).slice(1), raw = JSON.parse(readFileSync(join(DIR, 'lat_pose_squat.json'))), poses = Array.isArray(raw) ? raw : Object.values(raw)[0];
const names = [];
for (const id of ids) {
    const [v, i] = id.split('#'), k = labels.findIndex(l => l[1] === v && l[2] === i), s = poses[k]; if (!s) { console.log('沒有', id); continue; }
    const side = (fr) => (Math.abs(fr[29][2]) >= 0 && fr[29][2] < fr[30][2] ? [25, 27, 29, 31] : [26, 28, 30, 32]), good = s.map((fr, j) => (fr.every(p => !p[0] && !p[1]) ? null : j)).filter(j => j !== null), a = good[0], [kn, an, he, to] = side(s[a]);
    const P = (j, q) => [s[j][q][0] * 540, s[j][q][1] * 960], sh = Math.hypot(P(a, kn)[0] - P(a, an)[0], P(a, kn)[1] - P(a, an)[1]), hy = P(a, he)[1];
    const b = good.slice(1).reduce((m, j) => (P(j, he)[1] < P(m, he)[1] ? j : m), good[1]), cw = Math.round(2.2 * sh), ch = Math.round(1.25 * sh), x0 = Math.max(0, Math.min(540 - cw, Math.round(P(a, he)[0] - 1.1 * sh))), y0 = Math.max(0, Math.min(960 - ch, Math.round(hy - 0.85 * sh))), z = 270 / cw;
    const base = `${OUT}_${v}_${i}`, one = (j, pts, n) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `${FR}/${v}_idx_${i}_${j + 1}.jpg`, '-vf', `crop=${cw}:${ch}:${x0}:${y0},scale=270:-2,` + pts.map(([x, y, c]) => `drawbox=x=${Math.round((x - x0) * z) - 3}:y=${Math.round((y - y0) * z) - 3}:w=6:h=6:color=${c}:t=fill`).join(','), n]);
    one(a, [[...P(a, he), 'red']], base + '_a.png'); one(b, [[...P(a, he), 'red'], [...P(b, he), 'yellow']], base + '_b.png');
    execFileSync('convert', [base + '_a.png', base + '_b.png', '+append', '-gravity', 'south', '-background', 'white', '-splice', '0x18', '-pointsize', '14', '-annotate', '+0+1', `${id} label ${labels[k][6]} up ${Math.round((hy - P(b, he)[1]) / sh * 100)}% frame ${a + 1}>${b + 1}`, base + '_p.png']); names.push(base + '_p.png');
}
execFileSync('montage', [...names, '-tile', '3x', '-geometry', '+6+6', OUT], { stdio: ['ignore', 'ignore', 'pipe'] }); console.log(names.length);
