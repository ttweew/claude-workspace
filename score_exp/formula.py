# 分數的公式比較：python3 -I formula.py <資料夾>（new1 = 相似度改過、AI 還沒重新訓練）
import json,sys
from collections import defaultdict
rows=[r for k in ('mendeley','zenodo','ec3d','alex') for r in json.load(open(sys.argv[1]+'/'+k+'.json'))]
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(len(v)*p))] if v else None
F={'現在 P×S':lambda P,S:P*S,'0.4+0.6P':lambda P,S:(.4+.6*P)*S,'0.3+0.7P':lambda P,S:(.3+.7*P)*S,'P/0.7 上限 1':lambda P,S:min(1,P/.7)*S}
g=defaultdict(list)
for r in rows:
    if r['good'] is None or r['model']!='A' or r['view'] not in('side','oblique'): continue
    ok=(r['set']=='Mendeley' and r['label']=='good') or (r['set']=='Zenodo' and r['label']=='Standard') or (r['set']=='EC3D' and str(r['label'])=='1') or (r['set']=='ALEX' and r['label']=='ok')
    g[(r['workout'],r['set'],'做對' if ok else '做錯：'+str(r['label']))].append(r)
print('組 | 下 | '+' | '.join(F))
for k,v in sorted(g.items()):
    if len(v)<8: continue
    print(k,len(v),' | '.join(f"{q(s,.1):.0f}/{q(s,.5):.0f}/{q(s,.9):.0f}" for f in F.values() for s in [[f(r['good'],100 if r['sim'] is None else r['sim']) for r in v]]))
