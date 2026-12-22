import json,sys,statistics as st
from collections import defaultdict
rows=json.load(open(sys.argv[1]))
g=defaultdict(list)
for r in rows: g[(r['set'],r['workout'],r['model'],r['view'],r['label'])].append(r)
def q(v,p):
    v=sorted(v); return v[min(len(v)-1,int(len(v)*p))] if v else None
print('組 | 下 | 有分數 | 分數 25/50/75% | 相似 50% | 把握 50% | 到位% ')
for k,v in sorted(g.items()):
    s=[r['score'] for r in v if r['score'] is not None]
    if len(s)<5: continue
    sim=[r['sim'] for r in v if r['sim'] is not None and r['score'] is not None]; good=[r['good'] for r in v if r['good'] is not None]
    dp=[r for r in v if r['depth']]
    print(' | '.join(map(str,[*k,len(v),len(s),f"{q(s,.25)}/{q(s,.5)}/{q(s,.75)}",q(sim,.5),round(q(good,.5),2),round(100*sum(r['depth']=='good' for r in dp)/max(1,len(dp)))])))
def auc(a,b):
    if not a or not b: return None
    w=sum((x>y)+.5*(x==y) for x in a for y in b); return round(w/len(a)/len(b),3)
print('--- 分得開嗎（AUC：做對的分數比做錯的高的機率）')
for (s,w,m,v,l),rs in sorted(g.items()):
    good={'Mendeley':'good','Zenodo':'Standard','ALEX':'ok'}.get(s)
    if s=='EC3D' or good is None or l==good: continue
    a=g.get((s,w,m,v,good),[])
    f=lambda rr,k:[r[k] for r in rr if r['score'] is not None and r[k] is not None]
    if len(f(a,'score'))<5 or len(f(rs,'score'))<5: continue
    print(s,w,m,v,l,'分數',auc(f(a,'score'),f(rs,'score')),'相似',auc(f(a,'sim'),f(rs,'sim')),'把握',auc(f(a,'good'),f(rs,'good')),'下',len(f(a,'score')),len(f(rs,'score')))
