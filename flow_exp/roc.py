import json,sys
R=[r for r in json.load(open(sys.argv[1])) if r['judged'] and r['label'] in('0','1')]
N=12
def sus(v,n=N): return max((min(v[i:i+n]) for i in range(len(v)-n+1)), default=None)
def auc(p,n): return sum((a>b)+.5*(a==b) for a in p for b in n)/len(p)/len(n)
def rows(fn, r):
    d=[q for q in r['s'] if q['knee']<150]
    if len(d)<N: return None
    v=[fn(q) for q in d]; v=[-9 if x is None else x for x in v]
    return sus(v)
F={
 'h（現在）': lambda q: q['h'] if q['h']<=.6 else None,
 'h 不限上限': lambda q: q['h'],
 'h - f（腳跟比腳尖多升）': lambda q: q['h']-q['f'],
 'h - 0.5f': lambda q: q['h']-.5*q['f'],
 'h - max(f,0)': lambda q: q['h']-max(q['f'],0),
 'h - 0.5max(f,0)': lambda q: q['h']-.5*max(q['f'],0),
 'a': lambda q: q['a'],
 'a - f': lambda q: q['a']-q['f'],
 'min(h,a)': lambda q: min(q['h'],q['a']) if q['h']<=.6 else None,
 'h 膝蓋≥60 才看': lambda q: q['h'] if q['h']<=.6 and q['knee']>=60 else None,
 'h 膝蓋≥80 才看': lambda q: q['h'] if q['h']<=.6 and q['knee']>=80 else None,
 '-hx': lambda q: -q['hx'],
}
for name,fn in F.items():
    P=[rows(fn,r) for r in R if r['label']=='0']; Q=[rows(fn,r) for r in R if r['label']=='1']; P=[x for x in P if x is not None]; Q=[x for x in Q if x is not None]
    # 抓到 76% 時（現在的水準）誤報多少
    out=[]
    for tpr in (.6,.76,.85):
        t=sorted(P,reverse=True)[max(0,int(len(P)*tpr+.5)-1)]; out.append(f"抓{sum(x>=t for x in P)/len(P):.0%}誤{sum(x>=t for x in Q)/len(Q):.0%}(門檻{t:.2f})")
    print(name.ljust(20), 'AUC %.3f'%auc(P,Q), ' '.join(out))
