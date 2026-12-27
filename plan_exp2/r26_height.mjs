// 真人（REHAB26，只拿來對答案）：正側面 → 往鏡頭轉 10°、20°，量到的大腿差幾度；手機估計多高、多遠；和純幾何算的比
import { readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import { join } from 'node:path';
const S = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/', W = S + 'wt_height/', D = S + 'datasets/rehab26/';
const { parseSegments, setsOf, scoreSet, framesOf, repsOf, SIZE } = await import(W + 'tools/rehab26.mjs'), { readNpy } = await import(W + 'tools/npy.mjs'), { P } = await import(W + 'js/skeleton/landmarks.js');
const { shoot, squat } = await import(W + 'tests/person.mjs'), { LANDMARKS } = await import(W + 'js/skeleton/landmarks.js'), KEYS = LANDMARKS.map(([k]) => k);
const med = l => { const b = l.filter(Number.isFinite).sort((a, b) => a - b); return b.length ? b[b.length >> 1] : NaN; }, deg = r => r * 180 / Math.PI;
const files = new Map(), load = async f => { if (!files.has(f)) files.set(f, existsSync(f) ? await readNpy(f) : null); return files.get(f); };
const sets = setsOf(parseSegments(await readFile(D + 'Segmentation.csv', 'utf8'))).filter(s => s.exercise === 6 && s.camera !== 2 && s.v >= 70), scored = [], cam = {};
const F = SIZE.height / 2 / Math.tan(32.5 * Math.PI / 180);
for (const set of sets) { const npy = await load(join(D, 'mediapipe', 'ex6', set.video + '_cam' + set.camera + '_2d.npy')); if (!npy) continue; scored.push(await scoreSet(set, npy, SIZE, 'squat', null));
    if (set.v < 85) continue;
    for (const fr of framesOf(npy, set, SIZE)) { const p = fr.raw; if (!p) continue; const y = k => p[P[k]].y * SIZE.height, x = k => p[P[k]].x * SIZE.width; const la = y('LEFT_ANKLE'), ra = y('RIGHT_ANKLE'), sh = (y('LEFT_SHOULDER') + y('RIGHT_SHOULDER')) / 2, an = (la + ra) / 2, body = an - sh, hip = (y('LEFT_HIP') + y('RIGHT_HIP')) / 2;
        if (body < 200 || (an - hip) / body < 0.56 || Math.abs(x('LEFT_ANKLE') - x('RIGHT_ANKLE')) / body > 0.1) continue;
        const z = F * 1.39 / body; ((cam[set.camera] ||= {})[set.person] ||= []).push({ z, h: 0.08 + 1.39 * Math.abs(la - ra) / body * z / 0.32, mid: 0.08 + (an - SIZE.height / 2) / body * 1.39 }); } }
const rows = repsOf(scored).filter(r => r.label.correct && r.lowest[r.near]);
for (const c of [1, 3]) { const people = Object.values(cam[c] || {}); console.log('手機 ' + c + '：估計離人', med(people.flat().map(o => o.z)).toFixed(1), '公尺；高度（腳踝差）', people.map(l => med(l.map(o => o.h)).toFixed(2)).join(' '), '；假如放正，畫面中線離地', people.map(l => med(l.map(o => o.mid)).toFixed(2)).join(' '));
    for (const person of [1, 2, 3, 4, 5]) { const at = v => rows.filter(r => r.camera === c && r.person === person && r.v === v).map(r => r.lowest[r.near].thigh), base = med(at(90)); console.log('  第 ' + person + ' 位', [90, 80, 70].map(v => v + '°：' + med(at(v)).toFixed(1) + '（' + at(v).length + ' 下）').join(' '), '差', (med(at(80)) - base).toFixed(1), (med(at(70)) - base).toFixed(1)); } }
// 純幾何：蹲到大腿還差 25°、15°，往鏡頭轉 10°、20°
const see = (pose, at, phone) => Object.fromEntries(shoot(pose, at, phone, { noise: 0 }).map(([x, y], i) => [KEYS[i], [x * 480, y * 640]]));
for (const knee of [80, 90]) for (const d of [2.5, 3.5]) console.log('幾何 膝蓋 ' + knee + '° 離 ' + d + ' 公尺：', [0.45, 0.8, 1, 1.2, 1.4].map(h => { const l = yaw => { const p = see(squat({ knee }), { x: 0, z: d, yaw }, { h, pitch: 0 }), s = 'RIGHT'; return deg(Math.atan2(p[s + '_KNEE'][1] - p[s + '_HIP'][1], Math.abs(p[s + '_HIP'][0] - p[s + '_KNEE'][0]))); }; return h + 'm +' + (l(10) - l(0)).toFixed(1) + ' +' + (l(20) - l(0)).toFixed(1); }).join('｜'));
