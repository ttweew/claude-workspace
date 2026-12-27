// 手機放多高最準：四個動作主要的角度，人往手機這邊或另一邊轉 0～20°，站 2.5、3 公尺。只算幾何（沒有雜訊），角度用網站自己的函式
const W = '/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/wt_power/';
const M = await import(W + 'tests/person.mjs'), { P, LANDMARKS } = await import(W + 'js/skeleton/landmarks.js'), A = await import(W + 'js/analysis/angles.js');
const { shoot, squat, lunge, pushup, plank, lyingAt, FRAME, WIDE } = M;
const deg = r => r * 180 / Math.PI, KEYS = LANDMARKS.map(([k]) => k);
const ang3 = (a, b, c) => { const u = a.map((x, i) => x - b[i]), v = c.map((x, i) => x - b[i]); return deg(Math.acos(u.reduce((s, x, i) => s + x * v[i], 0) / Math.hypot(...u) / Math.hypot(...v))); };
const see = (pose, at, phone, frame) => Object.fromEntries(shoot(pose, at, phone, { noise: 0, frame }).map(([x, y, , v], i) => [KEYS[i], [x * frame.w, y * frame.h, v]]));
const ang2 = (p, a, b, c) => ang3([...p[a].slice(0, 2), 0], [...p[b].slice(0, 2), 0], [...p[c].slice(0, 2), 0]);
const level = p3 => (h, k) => deg(Math.atan2(p3[h][1] - p3[k][1], Math.hypot(p3[h][0] - p3[k][0], p3[h][2] - p3[k][2])));
// 每一項：姿勢、放哪裡、真的幾度、畫面上幾度（s：靠近鏡頭的那一側）
const near = yaw => (Math.cos(yaw * Math.PI / 180) >= 0 ? 'RIGHT' : 'LEFT');
const ITEMS = {
    '深蹲 大腿離水平（還差 25°）': { pose: squat({ knee: 90 }), lie: false, truth: (q, s) => level(q)(s + '_HIP', s + '_KNEE'), seen: (p, s) => deg(Math.atan2(p[s + '_KNEE'][1] - p[s + '_HIP'][1], Math.abs(p[s + '_HIP'][0] - p[s + '_KNEE'][0]))) },
    '深蹲 大腿離水平（到平行）': { pose: squat({ knee: 58 }), lie: false, truth: (q, s) => level(q)(s + '_HIP', s + '_KNEE'), seen: (p, s) => deg(Math.atan2(p[s + '_KNEE'][1] - p[s + '_HIP'][1], Math.abs(p[s + '_HIP'][0] - p[s + '_KNEE'][0]))) },
    '深蹲 上身前傾': { pose: squat({ knee: 70 }), lie: false, truth: q => deg(Math.atan2(q.RIGHT_SHOULDER[0] - q.RIGHT_HIP[0], q.RIGHT_SHOULDER[1] - q.RIGHT_HIP[1])), seen: p => { const m = k => [(p['LEFT_' + k][0] + p['RIGHT_' + k][0]) / 2, (p['LEFT_' + k][1] + p['RIGHT_' + k][1]) / 2], a = m('SHOULDER'), b = m('HIP'); return deg(Math.atan2(Math.abs(a[0] - b[0]), b[1] - a[1])); } },
    '弓箭步 前膝': { pose: lunge({ u: 1, front: 'RIGHT' }), lie: false, truth: q => ang3(q.RIGHT_HIP, q.RIGHT_KNEE, q.RIGHT_ANKLE), seen: p => ang2(p, 'RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE') },
    '伏地挺身 最低手肘': { pose: pushup({ bend: 1 }), lie: true, truth: (q, s) => ang3(q[s + '_SHOULDER'], q[s + '_ELBOW'], q[s + '_WRIST']), seen: (p, s) => ang2(p, s + '_SHOULDER', s + '_ELBOW', s + '_WRIST') },
    '伏地挺身 身體直線': { pose: pushup({ bend: 0 }), lie: true, truth: (q, s) => ang3(q[s + '_SHOULDER'], q[s + '_HIP'], q[s + '_ANKLE']), seen: (p, s) => ang2(p, s + '_SHOULDER', s + '_HIP', s + '_ANKLE') },
    '棒式 身體直線': { pose: plank(), lie: true, truth: (q, s) => ang3(q[s + '_SHOULDER'], q[s + '_HIP'], q[s + '_ANKLE']), seen: (p, s) => ang2(p, s + '_SHOULDER', s + '_HIP', s + '_ANKLE') }
};
const HEIGHTS = [0.2, 0.35, 0.45, 0.6, 0.75, 0.9, 1.05, 1.3, 1.5], YAWS = [-20, -10, 0, 10, 20];
for (const [name, it] of Object.entries(ITEMS)) { console.log('\n' + name);
    for (const how of ['立直', '對準人']) { const row = [];
        for (const h of HEIGHTS) { const err = [], tilt = [];
            for (const d of [2.5, 3]) for (const flip of [0, 180]) { const e = YAWS.map(yaw => { const y = yaw + flip, at = it.lie ? lyingAt(d, y) : { x: 0, z: d, yaw: y }, mid = it.lie ? 0.3 : 0.85, phone = { h, pitch: how === '立直' ? 0 : deg(Math.atan2(mid - h, d)) }, s = near(y); return it.seen(see(it.pose, at, phone, FRAME), s) - it.truth(it.pose, s); }); err.push(...e); tilt.push(Math.abs(e[3] - e[1]) / 2); }
            row.push(h + 'm ' + (err.reduce((a, b) => a + Math.abs(b), 0) / err.length).toFixed(1) + '/' + Math.max(...err.map(Math.abs)).toFixed(0) + '/' + (tilt.reduce((a, b) => a + b, 0) / tilt.length).toFixed(1)); }
        console.log('  ' + how + '（平均差/最多差/轉 10° 差）', row.join('  ')); } }
