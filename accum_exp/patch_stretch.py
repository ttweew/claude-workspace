import sys
p=sys.argv[1]+'/tools/real-activity.mjs'; s=open(p,encoding='utf-8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:70]); s=s.replace(a,b)
rep("['getup', 200]];","['getup', 200], ['stretch', 120]];")
rep("'raise', 'getup'].includes(kind)","'raise', 'getup', 'stretch'].includes(kind)")
rep("getup: 'stand' }[kind]","getup: 'stand', stretch: 'stand' }[kind]")
rep("    if (kind === 'getup') return getupScript(person, u, rnd);\n","    if (kind === 'getup') return getupScript(person, u, rnd);\n    if (kind === 'stretch') return stretchScript(person, u, rnd);\n")
rep("// 站在定位一直做約 11 秒；walk","""// 拉筋（12/27）：一腳往前踩，停在那裡 5～11 秒，再站起來；答案是休息（運動前後、兩組中間常做）。停著的時候身體會慢慢晃
function stretchScript(person, u, rnd) {
    const at = { x: u(-0.2, 0.2), z: u(1.8, 4), yaw: u(0, 360) }, how = { step: 1, split: u(0.45, 1), drop: 0.4, lean: u(0, 25), front: rnd() < 0.5 ? 'LEFT' : 'RIGHT', hands: [null, '叉腰', '抱胸', '往前'][Math.floor(rnd() * 4)] };
    const low = u(0.1, 0.95), sway = u(0, 0.05), sec = u(5, 11), stand = person.squat({ knee: 176, hands: '垂著' }), pose = h => person.lunge({ ...how, u: h });
    const move = (a, b, t) => [t, q => ({ pose: person.between(a, b, person.ease(q)), ...at })];
    return [[u(0.5, 2.5), () => ({ pose: stand, ...at })], move(stand, pose(low), u(0.7, 1.6)), [sec, q => ({ pose: pose(Math.max(0, Math.min(1, low + sway * Math.sin(q * sec * 1.7)))), ...at })], move(pose(low), stand, u(0.7, 1.6)), [u(1, 3), () => ({ pose: stand, ...at })]];
}
// 站在定位一直做約 11 秒；walk""")
open(p,'w',encoding='utf-8').write(s)
