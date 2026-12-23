import json,sys
D=sys.argv[1]; rd=lambda n:[json.loads(l) for l in open(f'{D}/g_{n}.jsonl')]
fr=rd('front_A')+rd('front_B'); di=rd('diagonal_A')+rd('diagonal_B'); mm=rd('mm_A')+rd('mm_B'); ec=rd('ec3d')
sets={'正對':fr,'斜45°':di,'MM-Fit':mm,'EC3D 0°':[r for r in ec if r['yaw']==0],'EC3D 30°':[r for r in ec if r['yaw']==30],'EC3D 45°':[r for r in ec if r['yaw']==45]}
pc=lambda x,p:x[min(len(x)-1,int(len(x)*p))]
for k in ('up','last','low','hipLow','hipUp','view'):
    print('==',k)
    for n,R in sets.items():
        x=sorted(r[k] for r in R if r[k] is not None)
        print('  ',n.ljust(9),'n',len(x),'空',sum(r[k] is None for r in R),'5% 25% 50% 75% 95%:',*(pc(x,p) for p in (.05,.25,.5,.75,.95)))
# 每個人的中間值：同一個人正對、斜著差多少
import collections,statistics as st
P=collections.defaultdict(dict)
for n,R in (('正',fr),('斜',di)):
    by=collections.defaultdict(list)
    for r in R:
        if r['low'] is not None: by[r['f'].split('_')[1]].append((r['up'] or 0,r['low'],r['hipLow']))
    for s,v in by.items(): P[s][n]=tuple(round(st.median(a[i] for a in v),2) for i in range(3))
print('每個人（up, low, hipLow）：'); print('  '.join(f"{s} 正{v.get('正')} 斜{v.get('斜')}\n" for s,v in sorted(P.items())))
print('報內夾的（不設條件）：')
c=collections.Counter(); 
for n,R in sets.items():
    for r in R:
        if r['cave']: c[(n,r.get('label') or ('對' if 'good' in r['f'] else '錯' if 'bad' in r['f'] else ''),r['f'][:11]+r['f'][-1] if 'who' not in r else r['who'],)]+=1
for k,v in sorted(c.items(),key=str): print('  ',*k,v)
