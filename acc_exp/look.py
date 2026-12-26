import json,statistics as st
P=json.load(open('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/acc_exp/pool.json'))
def sel(s,w,t): return [r for r in P if r['set']==s and r['w']==w and r['truth']==t]
def f(r,k):
    v=r['f'].get(k); return v if isinstance(v,(int,float)) else None
def show(name,rows,err):
    fl=[r for r in rows if err in r['rule']]; any_=[r for r in rows if r['rule']]
    ai=[r for r in rows if r['ai'] and r['ai']['label']==err]; vals=sorted(v for r in rows if (v:=f(r,err)) is not None)
    pr=sorted(r['ai']['probs'].get(err,0) for r in rows if r['ai'])
    q=lambda a,p: a[min(len(a)-1,int(len(a)*p))] if a else None
    print(f"{name:26} n={len(rows)} 規則說{err} {len(fl)} 規則任何 {len(any_)} AI說{err} {len(ai)} AI任何錯 {sum(1 for r in rows if r['ai'] and r['ai']['label']!='good')} | 量到 10/25/50/75/90%:",[q(vals,p) for p in (.1,.25,.5,.75,.9)],'| AI機率',[q(pr,p) for p in (.1,.25,.5,.75,.9)])
show('ALEX 腳跟有離地',sel('alex','squat','heel'),'heel'); show('ALEX 腳掌貼地',sel('alex','squat','ok'),'heel')
show('Mendeley 深蹲做對',sel('mendeley','squat','good'),'heel'); show('EC3D 深蹲做對',sel('ec3d','squat','good'),'heel')
show('Mendeley 深蹲做對(前傾)',sel('mendeley','squat','good'),'lean')
show('EC3D 弓箭步膝超過',sel('ec3d','lunge','knee'),'knee'); show('EC3D 弓箭步做對',sel('ec3d','lunge','good'),'knee')
show('EC3D 棒式塌腰',sel('ec3d','plank','sag'),'sag'); show('EC3D 棒式做對',sel('ec3d','plank','good'),'sag'); show('EC3D 棒式做對(太高)',sel('ec3d','plank','good'),'pike')
show('Mendeley 伏地挺身做對',sel('mendeley','pushup','good'),'sag'); show('Mendeley 伏地挺身做對(高)',sel('mendeley','pushup','good'),'pike')
from collections import Counter
for s,w,t in [('mendeley','squat','good'),('mendeley','pushup','good'),('mendeley','squat','bad'),('mendeley','pushup','bad'),('ec3d','plank','good')]:
    print(s,w,t,'規則',Counter(tuple(r['rule']) for r in sel(s,w,t)).most_common(8),'深度',Counter(r['depth'] for r in sel(s,w,t)))
print('漏掉的膝蓋', sorted(f(r,'knee') for r in sel('ec3d','lunge','knee') if 'knee' not in r['rule']))
print('漏掉的塌腰', sorted((f(r,'sag'),f(r,'pike')) for r in sel('ec3d','plank','sag') if 'sag' not in r['rule']))
print('漏掉的腳跟', sorted(f(r,'heel') or -1 for r in sel('alex','squat','heel') if 'heel' not in r['rule']))
