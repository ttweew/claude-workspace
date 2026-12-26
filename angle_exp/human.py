# 兩個人標同一條腿，角度會差幾度？用 COCO 官方量的標註誤差（每種關節的 sigma，同一批照片找不同人重標量出來的）模擬
#   python3 -I human.py <annotations.json> <people.json> <rows.json>；一個人標的點 ＝ 真的位置 ＋ 誤差（距離的均方根 ＝ sigma × √面積）
import json, sys, math, random
A={a['id']:a for a in json.load(open(sys.argv[1]))['annotations']}; P={str(p['id']):p for p in json.load(open(sys.argv[2]))}
SIG={'hip':.107,'knee':.087,'ankle':.089,'shoulder':.079}; random.seed(5)
KP='nose left_eye right_eye left_ear right_ear left_shoulder right_shoulder left_elbow right_elbow left_wrist right_wrist left_hip right_hip left_knee right_knee left_ankle right_ankle'.split()
def ang(a,b,c):
    u=(a[0]-b[0],a[1]-b[1]); w=(c[0]-b[0],c[1]-b[1]); l=math.hypot(*u)*math.hypot(*w); return math.degrees(math.acos(max(-1,min(1,(u[0]*w[0]+u[1]*w[1])/l)))) if l else None
rows=[x for x in json.load(open(sys.argv[3])) if x['j']=='knee' and x['near'] and x['view'] in('side','oblique') and x['a'] is not None]
one=[]; two=[]
for x in rows:
    a=A[int(x['id'])]; s=math.sqrt(a['area'])
    def pts(n):
        out=[]
        for j in('hip','knee','ankle'):
            i=KP.index(x['s']+'_'+j)*3; d=SIG[j]*s/math.sqrt(2)*n; out.append((a['keypoints'][i]+random.gauss(0,d),a['keypoints'][i+1]+random.gauss(0,d)))
        return out
    for _ in range(40):
        p,q=ang(*pts(1)),ang(*pts(1))
        if p is not None and q is not None: two.append(abs(p-q)); one.append(abs(p-x['t']))
f=lambda v:(lambda s:f'中位數 {s[len(s)//2]:.1f}°、平均 {sum(s)/len(s):.1f}°、九成在 {s[int(.9*len(s))]:.1f}° 以內')(sorted(v))
print(len(rows),'條腿；一個人標的和真的差：',f(one)); print('兩個人各標一次互相差：',f(two))
