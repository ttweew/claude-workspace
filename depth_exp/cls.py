import json,sys,collections
R=[r for r in json.load(open(sys.argv[1])) if r['ratio'] is not None and not r['front'] and r['min'] is not None]
def cl(m): return 0 if m<=95 else 1 if m<=110 else 2
S={'men A':[r for r in R if r['kind']=='mendeley' and r['M']=='A'],'mm A':[r for r in R if r['kind']=='mmfit' and r['M']=='A'],'men B':[r for r in R if r['kind']=='mendeley' and r['M']=='B'],'mm B':[r for r in R if r['kind']=='mmfit' and r['M']=='B']}
for n,v in S.items():
    out=[]
    for t in (.40,.45,.48,.50,.52,.55,.60,.65):
        tp=sum(r['ratio']<=t and r['min']<=95 for r in v); fn=sum(r['ratio']>t and r['min']<=95 for r in v); fp=sum(r['ratio']<=t and r['min']>95 for r in v); tn=len(v)-tp-fn-fp
        out.append(f"{t:.2f}: 到位抓到 {tp}/{tp+fn} 不到位誤當 {fp}/{fp+tn} 一致 {(tp+tn)/len(v):.0%}")
    print(n,len(v)); print('   '+'\n   '.join(out))
    c=collections.Counter(cl(r['min']) for r in v); print('   手肘分級',dict(c))
