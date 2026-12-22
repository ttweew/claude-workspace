import json,sys
from collections import defaultdict
rows=[r for f in sys.argv[2:] for r in json.load(open(f))]
w=sys.argv[1]
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(len(v)*p))]
g=defaultdict(list)
for r in rows:
    if r['workout']!=w or r['min'] is None or r['sim'] is None or r['model']!='A' : continue
    if r['label'] in ('bad',) : continue
    if r['set']=='EC3D' and str(r['label'])!='1': continue
    if r['set']=='Zenodo' and r['label']!='Standard': continue
    if r['view'] not in ('side','oblique'): continue
    g[(r['set'],int(r['min']//10*10))].append(r)
print('資料 最低角度 | 下 | 相似 25/50/75 | 把握 50 | 分數 50 | 說做對 %')
for k,v in sorted(g.items()):
    if len(v)<4: continue
    s=[r['sim'] for r in v]; c=[r['good'] for r in v if r['good'] is not None]; sc=[r['score'] for r in v if r['score'] is not None]
    print(k[0],k[1],'|',len(v),'|',f"{q(s,.25)}/{q(s,.5)}/{q(s,.75)}",'|',round(q(c,.5),2) if c else None,'|',q(sc,.5) if sc else None,'|',round(100*sum(r['ai']=='good' for r in v)/len(v)))
