// ALEX 有影格的每一下：每一張影格（膝蓋彎著時）影像量到腳轉幾度、AI 的點說腳跟高多少。node alex_curve.mjs <專案> <alexgym> <影格> <輸出> <第幾份> <幾份>
import { readFile, writeFile, access } from 'node:fs/promises'; import { spawnSync } from 'node:child_process'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { bank, angle } from './grad.mjs';
const [, , W, DIR, FR, OUT, part, parts] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), T = await imp('tools/alexgym.mjs'), { computeAngles } = await imp('js/analysis/angles.js'), { P, poseSide } = await imp('js/skeleton/landmarks.js');
const labels = JSON.parse(await readFile(join(DIR, 'squat_labels.json'), 'utf8')).slice(1), pose = T.parsePose(await readFile(join(DIR, 'lat_pose_squat.json'), 'utf8')), iw = 540, ih = 960, out = [];
for (let k = 0; k < labels.length; k++) { if (k % +parts !== +part) continue; const [, video, idx, , , , label] = labels[k], s = pose.samples[k]; if (!s) continue; try { await access(`${FR}/${video}_idx_${idx}_1.jpg`); } catch { continue; }
    const buf = spawnSync('ffmpeg', ['-loglevel', 'error', '-start_number', '1', '-i', `${FR}/${video}_idx_${idx}_%d.jpg`, '-vf', `scale=${iw}:${ih}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 28 }).stdout, img = j => buf.subarray(j * iw * ih, (j + 1) * iw * ih);
    let b = null, base = null; const rows = [];
    s.forEach((fr, j) => { if (!fr) return; const lm = fr.map(([x, y, z]) => ({ x, y, z, visibility: 1 })), ang = computeAngles(lm, 1080, 1920), side = poseSide({ landmarks: lm }), q = n => ({ x: lm[P[side + '_' + n]].x * iw, y: lm[P[side + '_' + n]].y * ih }), knee = ang[side + '_KNEE'], H = q('HEEL'), To = q('FOOT_INDEX'), K = q('KNEE'), A = q('ANKLE'), sh = Math.hypot(K.x - A.x, K.y - A.y);
        if (knee > 150 && (!base || j < 6)) { if (Math.abs(To.x - H.x) > 0.2 * sh) { base = { y: H.y, sh, side }; b = bank(img(j), iw, ih, H, To, sh); } return; }
        if (!base) return; const a = angle(b, img(j), iw, ih); rows.push([j + 1, Math.round(knee), +((base.y - H.y) / base.sh).toFixed(2), +a.A.toFixed(1), +a.s.toFixed(2), +a.s0.toFixed(2)]); });
    out.push({ video, idx, label, rows }); }
await writeFile(OUT, JSON.stringify(out)); console.log(part, out.length);
