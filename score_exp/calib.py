# AI 說的把握準不準（reliability）、溫度校正：python3 -I calib.py oof.json
import json,sys,math
rows=json.load(open(sys.argv[1]))
def sharpen(p,T,eps=0.005):
    v=[max(x,eps)**(1/T) for x in p]; s=sum(v); return [x/s for x in v]
def nll(rs,T): return sum(-math.log(max(1e-9,sharpen(r['probs'],T)[r['classes'].index(r['label'])])) for r in rs)/len(rs)
def ece(rs,T,n=10):
    b=[[] for _ in range(n)]
    for r in rs:
        p=sharpen(r['probs'],T) if T else r['probs']; k=max(range(len(p)),key=lambda i:p[i]); b[min(n-1,int(p[k]*n))].append((p[k],r['classes'][k]==r['label']))
    e=sum(abs(sum(c for c,_ in x)/len(x)-sum(o for _,o in x)/len(x))*len(x) for x in b if x)/len(rs)
    return e,[(i/n,len(x),round(sum(c for c,_ in x)/len(x),2),round(sum(o for _,o in x)/len(x),2)) for i,x in enumerate(b) if x]
for w in ['squat','pushup','lunge','plank']:
    for name,rs in [('全部',[r for r in rows if r['w']==w]),('只看真人',[r for r in rows if r['w']==w and r['s'].startswith('s')])]:
        if len(rs)<20: continue
        best=min((nll(rs,T/100),T/100) for T in range(20,201,5))
        e0,b0=ece(rs,None); e1,b1=ece(rs,best[1])
        print(w,name,len(rs),'NLL 1.0:',round(nll(rs,1),3),'最好 T',best[1],round(best[0],3),'ECE',round(e0,3),'→',round(e1,3))
        print('   以前（說的把握、幾下、平均把握、真的對）',b0); print('   校正後',b1)
