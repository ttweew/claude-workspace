# 快的比較，幾個種子的平均：python3 -I qsum.py <代號…>
import re,sys,os,statistics as st
S='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/accum_exp/'
N=['A MM深','A MM伏','A MM弓','A M深','A M伏','B MM深','B MM伏','B MM弓','B M深','B M伏']; RULE=int(os.environ.get('RULE','0'))
def read(t,s):
    l=open(f'{S}q_{t}_s{s}.txt').read().split('\n')[RULE]; r={}
    v=re.findall(r'(\d+)(?:\(錯(\d+)\))?/(\d+)', l.split('｜休息')[0])
    for n,(a,b,c) in zip(N,v): r[n+'/'+c]=int(a); r['認成別的（十項合計）']=r.get('認成別的（十項合計）',0)+int(b or 0)
    m=re.search(r'休息換錯 (\d+)\+(\d+)',l); r['休息換錯 A']=int(m[1]); r['休息換錯 B']=int(m[2]); r['準備時認錯/418']=int(re.search(r'自由時認錯 (\d+)',l)[1])
    q=re.findall(r'(\d+)/(\d+)', l.split('｜R24')[1].split('｜')[0]); 
    for n,(a,b) in zip(['R24 深側','R24 深斜','R24 深正','R24 弓側','R24 弓斜','R24 弓正','R24 桌側','R24 桌正'],q): r[n+'/'+b]=int(a)
    r['抬手抬腿誤/62']=int(re.search(r'抬手抬腿誤 (\d+)',l)[1])
    for a,b,c,d in re.findall(r'(EC3D|ALEX|ALEXown) (\S+) (\d+)／(\d+)',open(f'{S}e_{t}_s{s}.txt').read()): r[f'{a} {b}/{d}']=int(c)
    return r
R={t:[read(t,s) for s in range(1,8) if os.path.exists(f'{S}q_{t}_s{s}.txt') and os.path.exists(f'{S}e_{t}_s{s}.txt')] for t in sys.argv[1:]}
print(' '*24,*[f'{t}（{len(v)}）'.ljust(30) for t,v in R.items()])
for k in list(next(iter(R.values()))[0]): print(k.ljust(24-sum(ord(c)>255 for c in k)), *[(f"{st.mean([r.get(k,0) for r in v]):6.1f}  [{' '.join(str(r.get(k,0)) for r in v)}]").ljust(32) for v in R.values()])
