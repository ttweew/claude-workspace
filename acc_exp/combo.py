import json
P=json.load(open('/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/acc_exp/pool.json'))
sel=lambda s,w,t:[r for r in P if r['set']==s and r['w']==w and r['truth']==t]
v=lambda r,k:(lambda x:x if isinstance(x,(int,float)) else -1e9)(r['f'].get(k)); p=lambda r,k:r['ai']['probs'].get(k,0) if r['ai'] else 0
bad=sel('alex','squat','heel'); ok=sel('alex','squat','ok'); mg=sel('mendeley','squat','good'); eg=sel('ec3d','squat','good')
def row(name,fn): print(f"{name:52} 抓到 {sum(map(fn,bad))}/56  ALEX冤枉 {sum(map(fn,ok))}/239  Mendeley冤枉 {sum(map(fn,mg))}/236  EC3D冤枉 {sum(map(fn,eg))}/41")
rule=lambda r:'heel' in r['rule']; ai=lambda r:bool(r['ai']) and r['ai']['label']=='heel'
print('深蹲 腳跟離地'); row('規則',rule); row('AI',ai); row('規則或AI',lambda r:rule(r) or ai(r)); row('規則而且AI',lambda r:rule(r) and ai(r))
for t in (.4,.5,.6,.7): row(f'規則 或 AI 機率≥{t}',lambda r:rule(r) or p(r,'heel')>=t)
for lim in (9,10,11):
    for t in (.3,.4,.5): row(f'規則 或 (量到≥{lim}% 而且 AI≥{t})',lambda r:rule(r) or (v(r,'heel')>=lim and p(r,'heel')>=t))
for t in (.3,.4,.5): row(f'規則 而且 AI≥{t}',lambda r:rule(r) and p(r,'heel')>=t)
b=sel('ec3d','lunge','knee'); g=sel('ec3d','lunge','good')
def row2(name,fn): print(f"{name:52} 抓到 {sum(map(fn,b))}/41  冤枉 {sum(map(fn,g))}/46")
kr=lambda r:'knee' in r['rule']; print('弓箭步 膝蓋超過腳尖'); row2('規則',kr); row2('AI',lambda r:r['ai']['label']=='knee')
for lim in (2,4,6,8,10,14): row2(f'量到≥{lim}%',lambda r:v(r,'knee')>=lim)
print('漏掉的膝蓋量到', sorted(v(r,'knee') for r in b if not kr(r)))
s=sel('ec3d','plank','sag'); g=sel('ec3d','plank','good'); pg=sel('mendeley','pushup','good')
print('棒式塌腰'); 
for lim in (8,10,12,14,16): print(f'  塌超過 {lim}° 抓到 {sum(v(r,"sag")>=lim for r in s)}/30  EC3D 做對的 {sum(v(r,"sag")>=lim for r in g)}/33  Mendeley 伏地挺身做對的 {sum(v(r,"sag")>=lim for r in pg)}/{len(pg)}')
print('漏掉的塌腰量到', sorted(v(r,'sag') for r in s if 'sag' not in r['rule']))
print('漏掉的腳跟量到', sorted(v(r,'heel') for r in bad if not rule(r)))
print(P[0]['f'].keys())
