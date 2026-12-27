# 比「開始數的規則」：python3 -I cmp.py <資料夾 c0> <c1> <c2> …
import json,sys,collections as C
from pathlib import Path
N={'squat':'深蹲','pushup':'伏地挺身','lunge':'弓箭步','plank':'棒式'}
def load(d): return [r for i in range(4) for r in json.load(open(f'{d}/auto_{i}.json'))]
D={Path(d).name:load(d) for d in sys.argv[1:]}
key=lambda r:(r['name'],r['side'])
base=None
for tag,R in D.items():
    print('#####',tag)
    for src in ['mmfit','mendeley']:
        for side in 'AB':
            for lab in ['squat','pushup','lunge']:
                rs=[r for r in R if r['src']==src and r['side']==side and r['label']==lab]
                if not rs: continue
                f=[r['switches'][0] if r['switches'] else None for r in rs]
                ok=[(r,x) for r,x in zip(rs,f) if x and x[1]==lab]; bad=C.Counter(x[1] for x in f if x and x[1]!=lab)
                t=sorted(x[0]-r['start'] for r,x in ok)
                got=[sum(n for w,n in r['parts'] if w==lab) for r in rs]; other=sum(n for r in rs for w,n in r['parts'] if w!=lab)
                same=sum(g==r['hand'] for g,r in zip(got,rs)); truth=sum(r['n'] or 0 for r in rs) if src=='mmfit' else 0
                exact=sum(g==r['n'] for g,r in zip(got,rs)) if src=='mmfit' else ''
                print(f"{src:8s} {'MP' if side=='A' else 'YOLO':4s} {N[lab]:5s} {len(rs):4d} 組 自己開始 {len(ok):3d} 先認錯 {dict(bad)} 秒 {t[len(t)//2] if t else 0:.1f}/{t[int(len(t)*.9)] if t else 0:.1f}/{t[-1] if t else 0:.1f} 數到 {sum(got)}（自己選 {sum(r['hand'] for r in rs)}{'，標註 '+str(truth) if truth else ''}） 和自己選一樣 {same} 和標註一樣 {exact} 別的 {other}")
    rest=[r for r in R if r['src']=='rest']; w=C.Counter(); n=0; more=0
    for r in rest:
        s=[x for x in r['switches'] if r['span'][0]<=x[0]<=r['span'][1]+1]
        if s: w[s[0][1]]+=1; n+=1
    print(f"休息 {len(rest)} 段：換掉 {n} {dict(w)}")
