// 模擬的人對不對：骨頭長度、膝蓋角度、畫一張圖看
import * as M from './sim.mjs';
const d = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), ang = (a, b, c) => { const u = a.map((x, i) => x - b[i]), v = c.map((x, i) => x - b[i]); return Math.acos(u.reduce((s, x, i) => s + x * v[i], 0) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI; };
const show = (n, P) => console.log(n.padEnd(16), ['LEFT', 'RIGHT'].map(k => `大腿 ${d(P[k + '_HIP'], P[k + '_KNEE']).toFixed(2)} 小腿 ${d(P[k + '_KNEE'], P[k + '_ANKLE']).toFixed(2)} 膝 ${ang(P[k + '_HIP'], P[k + '_KNEE'], P[k + '_ANKLE']).toFixed(0)} 肘 ${ang(P[k + '_SHOULDER'], P[k + '_ELBOW'], P[k + '_WRIST']).toFixed(0)} 髖 ${ang(P[k + '_SHOULDER'], P[k + '_HIP'], P[k + '_KNEE']).toFixed(0)}`).join(' ｜ '), '屁股高', P.LEFT_HIP[1].toFixed(2), '肩高', P.LEFT_SHOULDER[1].toFixed(2));
show('站', M.squat({ knee: 176 })); show('蹲 90', M.squat({ knee: 90 })); show('蹲 60', M.squat({ knee: 60 }));
show('弓 0', M.lunge({ u: 0 })); show('弓 0（併腳）', M.lunge({ u: 0, step: 0 })); show('弓 1', M.lunge({ u: 1 }));
show('伏 上', M.pushup({ bend: 0 })); show('伏 下', M.pushup({ bend: 1 })); show('伏 塌', M.pushup({ bend: 0, sag: 0.12 })); show('跪 上', M.pushup({ bend: 0, kneel: true })); show('跪 下', M.pushup({ bend: 1, kneel: true }));
show('棒', M.plank({})); show('蹲撐', M.crouch()); for (const p of [0, 0.8, 1.6, 2.4, 3.1]) show('走 ' + p, M.walk({ phase: p }));
