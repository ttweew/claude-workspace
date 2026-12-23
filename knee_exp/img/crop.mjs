// 照骨架把人的下半身切出來看：node crop.mjs <專案> <錄製檔> <影片畫面.jpg> <毫秒> <輸出>
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process';
const [repo, rec, img, t, out] = process.argv.slice(2); const { parseRecording } = await import(pathToFileURL(repo + '/js/data/replay-core.js').href);
const p = parseRecording(readFileSync(rec, 'utf8')), f = p.frames.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)), q = f.raw;
const [W, H] = execFileSync('identify', ['-format', '%w %h', img]).toString().split(' ').map(Number);
const xs = [23, 24, 25, 26, 27, 28].map(i => q[i].x * W), ys = [11, 12, 27, 28].map(i => q[i].y * H), cx = (Math.min(...xs) + Math.max(...xs)) / 2, h = (Math.max(...ys) - Math.min(...ys)) * 1.25, w = h * .9;
const dots = [[25, 'red'], [26, 'red'], [27, 'cyan'], [28, 'cyan']].flatMap(([i, c]) => ['-fill', c, '-draw', `circle ${q[i].x * W},${q[i].y * H} ${q[i].x * W + 3},${q[i].y * H}`]);
execFileSync('convert', [img, ...dots, '-crop', `${Math.round(w)}x${Math.round(h)}+${Math.max(0, Math.round(cx - w / 2))}+${Math.max(0, Math.round(Math.min(...ys) - h * .08))}`, '+repage', '-resize', '360x400!', out]);
