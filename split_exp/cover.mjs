// 練習題裡，和 w17 像的深蹲有多少：每一種來源的特徵分布。node cover.mjs <專案> <資料表>
import { join } from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs';
const [, , W, ROWS] = process.argv, imp = p => import(pathToFileURL(join(W, p)).href), { readRowsTable } = await imp('tools/real-activity.mjs');
const rows = readRowsTable(readFileSync(ROWS, 'utf8')); console.log(JSON.stringify({ ...rows[0], x: undefined }), JSON.stringify(rows[0].x).slice(0, 200));
const q = (v, p) => { v = v.filter(Number.isFinite).sort((a, b) => a - b); return v.length ? +v[Math.floor(p * (v.length - 1))].toFixed(2) : null; };
const show = (name, r) => console.log(name.padEnd(22), String(r.length).padStart(5), ['knee', 'kneeRange', 'hipMove', 'legsMin', 'hands', 'handsMove', 'spread', 'elbow'].map(k => `${k} ${q(r.map(z => z.x[k]), .1)}/${q(r.map(z => z.x[k]), .5)}/${q(r.map(z => z.x[k]), .9)}`).join('  '));
const sq = rows.filter(r => r.l === 'squat'); show('真人 MM-Fit 深蹲', sq.filter(r => r.s[0] === 'm')); show('真人 Mendeley 深蹲', sq.filter(r => r.s[0] === 's' && r.k !== 'sim')); show('模擬 深蹲', sq.filter(r => r.k === 'sim'));
show('w17', sq.filter(r => r.s === 'm17')); 
// 像 w17：正面、膝蓋角度變很少、屁股動很多
const like = r => r.x.kneeRange < 25 && r.x.hipMove > .7 && r.x.legsMin < 1.1; const c = {}; for (const r of rows.filter(like)) { const k = r.l + '／' + r.k + '／' + (r.s[0] === 'm' ? (r.s === 'm17' ? 'w17' : 'MM-Fit') : r.k === 'sim' ? '模擬' : 'Mendeley'); c[k] = (c[k] || 0) + 1; } console.log('像 w17 的（膝蓋變不到 25°、屁股動 0.7 以上）：', c);
