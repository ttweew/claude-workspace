import sys
W=sys.argv[1]
def edit(name, pairs):
    p=W+'/'+name; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(name,s.count(a),a[:70]); s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
edit('tests/person.mjs',[("// 伏地挺身：bend 0（撐直）～1（最低）",'''// 跪著（12/27）：front 沒給是兩膝著地、上身立著；給了就是單膝跪地，那隻腳踩在前面。從地上站起來一定會經過，看起來和弓箭步最低的時候一樣
//   hand：手撐在前面那隻膝蓋上
export function kneel({ front = null, lean = 5, hand = false } = {}) {
    const h = 0.06 + BONE.thigh - 0.01, isFront = k => k === front, hip = [0, h, 0];
    return body({ hip, lean, ...(hand && front ? { wrists: both((s, k) => (isFront(k) ? [0.36, BONE.ankle + BONE.shank + 0.08, s * 0.12] : [Math.sin(rad(lean)) * BONE.torso, h + Math.cos(rad(lean)) * BONE.torso - 0.54, s * 0.22])) } : {}),
        knees: both((s, k) => (isFront(k) ? [BONE.thigh - 0.02, BONE.ankle + BONE.shank, s * 0.1] : [0.04, 0.06, s * 0.1])), ankles: both((s, k) => (isFront(k) ? [BONE.thigh - 0.04, BONE.ankle, s * 0.1] : [0.04 - BONE.shank, 0.12, s * 0.1])),
        feet: both((s, k) => (isFront(k) ? [[BONE.thigh - 0.09, 0.03, s * 0.1], [BONE.thigh + 0.1, 0.02, s * 0.12]] : [[-BONE.shank, 0.17, s * 0.1], [0.02 - BONE.shank, 0.02, s * 0.12]])) });
}
// 伏地挺身：bend 0（撐直）～1（最低）''')])
edit('tools/real-activity.mjs',[("['raise', 240]];","['raise', 240], ['getup', 200]];"),
 ("['split', 'walk', 'squat', 'desk', 'raise'].includes(kind)","['split', 'walk', 'squat', 'desk', 'raise', 'getup'].includes(kind)"),
 ("desk: 'pushup', raise: 'stand' }[kind]","desk: 'pushup', raise: 'stand', getup: 'stand' }[kind]"),
 ("    if (kind === 'raise') return raiseScript(person, u, rnd);\n","    if (kind === 'raise') return raiseScript(person, u, rnd);\n    if (kind === 'getup') return getupScript(person, u, rnd);\n"),
 ("// 站在定位一直做約 11 秒；walk","""// 從地上站起來、跪下去（12/27）：答案是休息。伏地挺身、棒式做完一定會單膝跪著站起來，那一刻和弓箭步最低的時候一樣，可是只有一次
function getupScript(person, u, rnd) {
    const at = { x: u(-0.2, 0.2), z: u(1.8, 4), yaw: u(0, 360) }, front = rnd() < 0.5 ? 'LEFT' : 'RIGHT', hand = rnd() < 0.5, lean = u(0, 35), hold = [u(0.2, 2.5), u(0.2, 1.5), u(2.5, 5)];
    const low = person.kneel({ lean: u(0, 15) }), half = person.kneel({ front, lean, hand }), up = person.lunge({ u: 0, step: u(0.4, 1), split: u(0.4, 0.7), front }), stand = person.squat({ knee: 176, hands: '垂著' }), amble = rnd() < 0.5;
    const move = (a, b, sec) => [sec, q => ({ pose: person.between(a, b, person.ease(q)), ...at })], stay = (p, sec) => [sec, () => ({ pose: p, ...at })];
    const rise = [...(rnd() < 0.6 ? [stay(low, hold[0]), move(low, half, u(0.4, 1.2))] : []), stay(half, hold[1]), move(half, up, u(0.5, 1.3)), move(up, stand, u(0.3, 0.8))];
    const after = amble ? [hold[2], q => ({ pose: person.walk(q * 6 * hold[2], 0.5), ...at })] : stay(stand, hold[2]);
    // 一半站起來就好，一半再跪回去
    return rnd() < 0.5 ? [...rise, after, stay(stand, 3)] : [...rise, after, move(stand, up, u(0.4, 0.9)), move(up, half, u(0.6, 1.4)), stay(half, u(0.5, 3))];
}
// 站在定位一直做約 11 秒；walk""")])
