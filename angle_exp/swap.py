# 事後加的：左右腳認反的有幾條（AI 說的左膝、左踝，離人工標的右膝、右踝比較近，而且近一半以上）
import json, sys, math
P={str(p['id']):p for p in json.load(open(sys.argv[1]))}; R={}
for f in sys.argv[2:]: R.update(json.load(open(f))['out'])
KP='nose left_eye right_eye left_ear right_ear left_shoulder right_shoulder left_elbow right_elbow left_wrist right_wrist left_hip right_hip left_knee right_knee left_ankle right_ankle'.split()
rows=[x for x in json.load(open('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/angle_exp/out/rows_lite.json')) if x['j']=='knee' and x['a'] is not None]
def hum(p,n): i=KP.index(n)*3; return p['kp'][i:i+3]
def st(d): a=sorted(map(abs,d)); n=len(a); return f'{n} 條：中位數 {a[n//2]:.1f}°、平均 {sum(a)/n:.1f}°、九成在 {a[int(.9*n)]:.1f}° 以內、10° 以內 {sum(v<=10 for v in a)/n*100:.0f}%'
def swapped(x):
    p=P[x['id']]; r=R[x['id']]['pts']; o='right' if x['s']=='left' else 'left'; same=opp=0; k=0
    for j in('knee','ankle'):
        a=r[f"{x['s']}_{j}".upper()]; h,g=hum(p,f"{x['s']}_{j}"),hum(p,f'{o}_{j}')
        if not g[2]: return None
        same+=math.hypot(a[0]-h[0],a[1]-h[1]); opp+=math.hypot(a[0]-g[0],a[1]-g[1])
    return opp<same*.5
for name,f in(('主要（靠近鏡頭、側面或斜側面）',lambda x:x['near'] and x['view'] in('side','oblique')),('所有方向、兩條腿',lambda x:True)):
    g=[x for x in rows if f(x)]; s=[swapped(x) for x in g]
    print(name,'｜全部',st([x['a']-x['t'] for x in g])); print('   認反',sum(v is True for v in s),'條，看不出來（另一隻腳沒標）',sum(v is None for v in s),'條；拿掉認反的',st([x['a']-x['t'] for x,v in zip(g,s) if v is not True]))
