import json,glob,sys,statistics as st
R=[json.loads(l) for f in sorted(glob.glob(sys.argv[1]+'_*.jsonl')) for l in open(f)]
R.sort(key=lambda r:r['id'])
if len(sys.argv)>2:
    for r in R: print(r['id'][-3:], ' '.join(f"{v}:{r[v]['n']}下 上下{r[v]['up'] or 0:.0f} 前後{r[v]['fwd'] or 0:.0f} 左右{r[v]['left'] or 0:.0f}" for v in ('side','diagonal','front') if v in r))
for v in ('side','diagonal','front'):
    for k in ('up','fwd','left'):
        x=[r[v][k] for r in R if v in r and r[v][k]]; x.sort(); print(v,k,'p10/50/90 %.0f/%.0f/%.0f'%(x[len(x)//10],x[len(x)//2],x[len(x)*9//10]), end='  ')
    print()
def pair(a,b,k):
    x=[(r[a][k],r[b][k]) for r in R if a in r and b in r and r[a][k] and r[b][k]]
    d=[q-p for p,q in x]; print(k,a,b,'n',len(x),'差的中位數 %.1f'%st.median(d),'絕對值中位數 %.1f'%st.median([abs(v) for v in d]),'比例 %.2f'%st.median([q/p for p,q in x]))
for k in ('up','fwd','left'):
    pair('side','diagonal',k); pair('side','front',k)
