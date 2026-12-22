import { pathToFileURL } from 'node:url';
const R = process.argv[2], { POSES } = await import(pathToFileURL(R + '/js/ui/demo.js').href), f = v => v.toFixed(1);
const SUB = { squat: '計次 · 看膝蓋', pushup: '計次 · 看手肘', plank: '計時 · 一直線', lunge: '計次 · 看膝蓋' }, NAME = { squat: '深蹲', pushup: '伏地挺身', plank: '棒式', lunge: '弓箭步' };
console.log(JSON.stringify(Object.keys(SUB).map(id => { const p = POSES[id](1); let arc = '';
    if (p.angle) { const { at: b, from: a, to: c } = p.angle, toward = q => { const l = Math.hypot(q[0] - b[0], q[1] - b[1]); return [b[0] + (q[0] - b[0]) / l * 16, b[1] + (q[1] - b[1]) / l * 16]; }; const p1 = toward(a), p2 = toward(c), cross = (a[0] - b[0]) * (c[1] - b[1]) - (a[1] - b[1]) * (c[0] - b[0]); arc = 'M' + f(p1[0]) + ' ' + f(p1[1]) + 'A16 16 0 0 ' + (cross > 0 ? 1 : 0) + ' ' + f(p2[0]) + ' ' + f(p2[1]); }
    return { id, name: NAME[id], sub: SUB[id], d: p.lines.map(l => 'M' + l.map(q => f(q[0]) + ' ' + f(q[1])).join('L')).join(''), arc, head: [f(p.head[0]), f(p.head[1])] }; })));
