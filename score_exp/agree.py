import json,sys
from collections import defaultdict
rows=[r for f in sys.argv[1:] for r in json.load(open(f))]
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(len(v)*p))] if v else None
g=defaultdict(lambda: defaultdict(list))
for r in rows:
    if r['score'] is None or r['model']!='A': continue
    k=(r['set'],r['workout'],r['view'],r['label'])
    rule='規則沒報錯' if not r['errors'] else '規則報錯'
    ai='AI 做對' if r['ai']=='good' else 'AI 做錯'
    g[k][(rule,ai)].append(r['score'])
for k,v in sorted(g.items(),key=lambda x:str(x[0])):
    if sum(map(len,v.values()))<15: continue
    print(k,'; '.join(f"{a[0]}/{a[1]} {len(s)} 下 分數 {q(s,.1)}/{q(s,.5)}/{q(s,.9)}" for a,s in sorted(v.items())))
