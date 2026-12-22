import json,sys,statistics as st,collections
R=[r for r in json.load(open(sys.argv[1])) if r['ratio'] is not None]
A=[r for r in R if not r['front'] and r['min'] is not None]
def corr(x,y):
    mx,my=st.mean(x),st.mean(y); return sum((a-mx)*(b-my) for a,b in zip(x,y))/ (sum((a-mx)**2 for a in x)*sum((b-my)**2 for b in y))**.5
def fit(x,y):
    mx,my=st.mean(x),st.mean(y); b=sum((a-mx)*(c-my) for a,c in zip(x,y))/sum((a-mx)**2 for a in x); return my-b*mx,b
g=collections.defaultdict(list)
for r in A: g[(r['kind'],r['M'],r['view'])].append(r)
for k,v in sorted(g.items()):
    if len(v)<12: continue
    x=[r['ratio'] for r in v]; y=[r['min'] for r in v]; a,b=fit(x,y); res=[yy-(a+b*xx) for xx,yy in zip(x,y)]
    q=sorted(x); print(k,len(v),'r=%.2f'%corr(x,y),'min 中位 %.0f'%st.median(y),'比例 中位 %.2f（%.2f～%.2f）'%(st.median(x),q[len(q)//10],q[len(q)*9//10]),'fit %.0f + %.0f×'%(a,b),'殘差 SD %.1f'%st.pstdev(res))
print('--- 依照手肘的深度，肩膀比例的分佈（MediaPipe 側面）')
for lo,hi in ((0,70),(70,80),(80,95),(95,110),(110,125),(125,180)):
    v=[r['ratio'] for r in A if r['M']=='A' and r['view'] in('side','oblique') and lo<r['min']<=hi]
    if v: v.sort(); print(lo,hi,len(v),'%.2f %.2f %.2f'%(v[len(v)//4],v[len(v)//2],v[len(v)*3//4]))
