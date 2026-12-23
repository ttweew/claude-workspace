import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const W = process.argv[2], imp = p => import(pathToFileURL(join(W, p)).href), S = await imp('tests/person.mjs'), { P } = await imp('js/skeleton/landmarks.js'), { propHeight, propLimit } = await imp('js/analysis/prop.js'), { viewRatio } = await imp('js/analysis/view.js');
const arms = (o, dx, wx) => { for (const [k, s] of [['LEFT', 1], ['RIGHT', -1]]) { const x = o[k + '_SHOULDER'][0]; o[k + '_ELBOW'] = [x + dx, 0.03, s * 0.18]; o[k + '_WRIST'] = [x + wx, 0.03, s * 0.12]; } return o; };
for (const [n, pose] of [['原本', S.plank()], ['往前6', arms(S.plank(), 0.06, 0.31)]]) for (const [cn, d, yaw] of [['櫃子上', 1.8, 15], ['桌上', 1.8, 15]]) {
    const L = S.shoot(pose, S.lyingAt(d, yaw), S.PHONES[cn], { noise: 0 }).map(q => ({ x: q[0], y: q[1], visibility: q[3] })), v = k => ['LEFT_', 'RIGHT_'].map(s => k + s[0] + ' ' + [L[P[s + k]]].map(q => q.x.toFixed(2) + ',' + q.y.toFixed(2) + '(' + q.visibility.toFixed(2) + ')')).join(' ');
    console.log(n, cn, d, yaw, propHeight({ landmarks: L, width: S.FRAME.w, height: S.FRAME.h, view: { ratio: viewRatio(L, S.FRAME.w, S.FRAME.h) } })?.toFixed(2), v('SHOULDER'), v('ELBOW'), v('ANKLE'), 'pose', JSON.stringify(['LEFT', 'RIGHT'].map(k => [pose[k + '_SHOULDER'], pose[k + '_ELBOW']])));
}
