// 分享預覽圖的火柴人照 demo.js 的 squat(1) 重畫（線、關節、膝蓋的弧線和度數）
import { readFileSync, writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
const W = process.argv[2], { POSES } = await import(W + '/js/ui/demo.js'), f = v => +v.toFixed(1);
const pose = POSES.squat(1), p = W + '/tools/og-image.html'; let t = readFileSync(p, 'utf8');
const [body, arm] = pose.lines, path = l => 'M' + l.map(q => f(q[0]) + ' ' + f(q[1])).join('L');
const [shoulder, hip, knee, ankle] = body, dir = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
const u = dir(knee, hip), v = dir(knee, ankle), R = 14, deg = Math.round(Math.acos(u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI);
const rep = (re, s) => { const m = t.match(re); if (!m) throw new Error('找不到 ' + re); t = t.replace(re, s); };
rep(/<path d="M[\d. ]+L[^"]+"\/><path d="M[^"]+"\/><circle cx="[\d.]+" cy="[\d.]+" r="9" stroke-width="5"\/>/, `<path d="${path(body)}"/><path d="${path(arm)}"/><circle cx="${f(pose.head[0])}" cy="${f(pose.head[1])}" r="9" stroke-width="5"/>`);
const a = [knee[0] + u[0] * R, knee[1] + u[1] * R], b = [knee[0] + v[0] * R, knee[1] + v[1] * R];
rep(/<path d="M[\d. ]+A14 14 0 0 0 [\d. ]+" stroke="#3DC98A"/, `<path d="M${f(a[0])} ${f(a[1])}A14 14 0 0 0 ${f(b[0])} ${f(b[1])}" stroke="#3DC98A"`);
const dots = [shoulder, hip, knee, ankle, ...arm.slice(1)];
rep(/(<g fill="#3DC98A" stroke="#1B1D20" stroke-width="1\.6">)[\s\S]*?(<\/g>)/, '$1' + dots.map((q, i) => `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="${i === 2 ? 5.4 : i > 3 ? 3.8 : 4.4}"/>`).join('') + '$2');
rep(/<rect x="[\d.]+" y="[\d.]+" width="38" height="19" rx="9\.5" fill="#3DC98A"\/><text x="[\d.]+" y="[\d.]+"([^>]*)>\d+°<\/text>/, `<rect x="${f(knee[0] + 8.5)}" y="${f(knee[1] - 9.7)}" width="38" height="19" rx="9.5" fill="#3DC98A"/><text x="${f(knee[0] + 28.5)}" y="${f(knee[1] + 4.1)}"$1>${deg}°</text>`);
writeFileSync(p, t); console.log(path(body), path(arm), '膝', deg, pose.head.map(f).join(','));
