import json,sys
R=[json.loads(l) for f in sys.argv[1:] for l in open(f) if l.startswith('{')]
g=sum(r['gaps'] for r in R); s=sum(r['starts'] for r in R); keys=list(R[0]['hit'])
print('兩下之間',g,'開頭',s)
for t in ['0.03','0.04','0.05','0.06','0.08','0.12']:
    print('動不到',t,' '.join(f"{k.split('/')[1]}ms {sum(r['hit'][k] for r in R)/max(1,g)*100:3.0f}%|{sum(r['before'][k] for r in R)/max(1,s)*100:3.0f}%" for k in keys if k.split('/')[0]==t))
