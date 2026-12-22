import json,sys
from collections import defaultdict
def load(d): return [r for k in ('mendeley','zenodo','ec3d','alex','mmfit') for r in (json.load(open(f'{d}/{k}.json')) if __import__('os').path.exists(f'{d}/{k}.json') else [])]
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(len(v)*p))] if v else None
D=[(d,load(d)) for d in sys.argv[1:]]; G=defaultdict(dict)
for d,rows in D:
    t=defaultdict(list)
    for r in rows:
        if r['good'] is None or r['view'] not in ('side','oblique'): continue
        t[(r['workout'],r['set'],r['model'],str(r['label']))].append(r)
    for k,v in t.items(): G[k][d]=v
for k in sorted(G):
    if max(len(v) for v in G[k].values())<8: continue
    print(k,' | '.join(f"{d}: {len(v)} 下 說做對 {100*sum(r['ai']=='good' for r in v)/len(v):.0f}% 把握 {q([r['good'] for r in v],.25):.2f}/{q([r['good'] for r in v],.5):.2f} 分 {q([r['score'] for r in v],.5)}" for d,v in G[k].items()))
