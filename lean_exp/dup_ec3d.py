# EC3D：371 段骨架有沒有一模一樣的；MM-Fit：剪出來的每一片影片指紋有沒有一樣的
import json,sys,hashlib,collections
d=json.load(open(sys.argv[1])); L=d if isinstance(d,list) else d.get('sequences'); print('EC3D', len(L), list(L[0].keys()))
h=collections.defaultdict(list)
for i,s in enumerate(L):
    k=[x for x in s if isinstance(s[x],list)][0]; h[hashlib.md5(json.dumps(s[k]).encode()).hexdigest()].append(i)
print('一模一樣的組', [v for v in h.values() if len(v)>1][:10])
# 差一點點的：每一段取 10 格，比平均差
import math
def sig(s):
    k=[x for x in s if isinstance(s[x],list)][0]; f=s[k]; n=len(f); out=[]
    def flat(x):
        for y in x:
            if isinstance(y,list): yield from flat(y)
            elif isinstance(y,(int,float)): yield y
            else: return
    for j in range(8): out+=list(flat(f[int(j*(n-1)/7)] if isinstance(f[0],list) else []))[:60]
    return out
S=[sig(s) for s in L]; P=[]
for i in range(len(S)):
    for j in range(i+1,len(S)):
        a,b=S[i],S[j]
        if len(a)!=len(b) or not a: continue
        P.append((sum(abs(x-y) for x,y in zip(a,b))/len(a),i,j))
P.sort(); print('最像的', [(round(p[0],4),p[1],p[2]) for p in P[:6]], '中位', round(P[len(P)//2][0],3) if P else None)
