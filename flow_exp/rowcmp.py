# 兩份資料表的規則表現：python3 rowcmp.py <新> <舊>
import json,sys,collections
A,B=[json.load(open(p))['rows'] for p in sys.argv[1:3]]
def tab(rows):
    d=collections.defaultdict(lambda:[0,0,0]); f=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0]))
    for r in rows:
        k=(r['w'],r['c']); d[k][0]+=1; ok=(not r['e']) if r['c']=='good' else (r['c'] in r['e']); d[k][1]+=ok
        if r['c']=='heel' and r['x'].get('heel') is None: d[k][2]+=1
        x=f[k][r['f']]; x[0]+=1; x[1]+=ok
    return d,f
(a,fa),(b,fb)=tab(A),tab(B)
for k in sorted(a): print(k,'舊',b[k][1],'/',b[k][0],'沒量到',b[k][2],' 新',a[k][1],'/',a[k][0],'沒量到',a[k][2])
for k in (('squat','heel'),('squat','good')):
    print(k); 
    for f in sorted(set(fa[k])|set(fb[k])):
        x,y=fb[k][f],fa[k][f]
        if x!=y: print('  ',f,'舊',x[1],'/',x[0],'→ 新',y[1],'/',y[0])
