import json,sys
R=[r for r in json.load(open(sys.argv[1])) if r['judged'] and r['label'] in('0','1')]
def win(r):
    d=[q for q in r['s'] if q['knee']<150 and q['h']<=.6]
    if len(d)<12: return None
    h=[q['h'] for q in d]; b=max(range(len(d)-11), key=lambda i:min(h[i:i+12])); w=d[b:b+12]
    if min(q['h'] for q in w)<=.14: return None
    return [sorted(q['dv'][k] for q in w)[6] for k in range(5)], sorted(q['knee'] for q in w)[6]
T=[win(r) for r in R if r['label']=='0']; F=[win(r) for r in R if r['label']=='1']; T=[x for x in T if x]; F=[x for x in F if x]
print('真的離地而且有報',len(T),'誤報',len(F))
for k,n in enumerate(['肩膀左右差','屁股左右差','膝蓋左右差','腳踝左右差','腳跟左右差']):
    a=sorted(x[0][k] for x in T); b=sorted(x[0][k] for x in F); q=lambda v:[round(v[int(len(v)*p)],2) for p in (.1,.25,.5,.75,.9)]
    print(n,'真',q(a),'誤',q(b))
    print('     上限 → 留下的真／誤：',' '.join(f"{lim}:{sum(x<=lim for x in a)}/{sum(x<=lim for x in b)}" for lim in (.05,.1,.15,.2,.3,.4)))
