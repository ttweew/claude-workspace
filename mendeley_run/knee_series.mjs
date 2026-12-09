// 一個錄製檔 → 每 0.5 秒的左右膝角度（網站平滑後的）、數到的每一下（最低角度），看為什麼沒數到
import { readFile } from 'node:fs/promises';
import { parseRecording, analyzeRecording, ANGLE_KEYS } from '/home/user/claude-workspace/js/data/replay-core.js';
const text = await readFile(process.argv[2], 'utf8');
const p = parseRecording(text);
const r = await analyzeRecording(p, p.meta.videoWidth, p.meta.videoHeight, { workout: process.argv[3] || 'squat' });
const A = ANGLE_KEYS.length, iL = ANGLE_KEYS.indexOf('LEFT_KNEE'), iR = ANGLE_KEYS.indexOf('RIGHT_KNEE');
const line = [];
for (let i = 0; i < r.n; i += 8) {   // 每秒 15 格 → 約 0.5 秒一個
  const L = r.angles[i * A + iL], R = r.angles[i * A + iR];
  line.push(r.t[i].toFixed(1) + ':' + (isNaN(L) ? '-' : Math.round(L)) + '/' + (isNaN(R) ? '-' : Math.round(R)));
}
console.log(line.join(' '));
console.log('reps:', r.reps.map(x => Math.round(x.min)).join(' '));
