import json,sys
from collections import defaultdict
def med(v): v=sorted(v); return v[len(v)//2]
for f in sys.argv[1:]:
    g=defaultdict(list)
    for r in json.load(open(f)): g[(r['fam'],r['w'],r['set'],r['c'])].append(r)
    print(f.split('/')[-1])
    for k,v in sorted(g.items()): print('  ',*k,len(v),'分數中位',round(med([r['score'] for r in v])),'說做對(把握>其他)',sum(r['p']>=.5 for r in v))
