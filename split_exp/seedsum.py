# 五個種子的平均：python3 -I seedsum.py <代號…>（第 1 個種子在 eval_<代號>.txt）
import re,sys,statistics as st,os
S='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/split_exp/'
def read(p):
    r={}; side='A'
    for l in open(p):
        if l.startswith('== '): side='A' if 'MediaPipe' in l else 'B'
        m=re.match(r'(mmfit|mendeley) (\S+)\s+段\s*(\d+) 自己開始數對的\s+(\d+).*數到 (\d+)/(\d+)',l)
        if m: r[side+' '+m[1]+' '+m[2]+' 組/'+m[3]]=int(m[4]); r[side+' '+m[1]+' '+m[2]+' 下/'+m[6]]=int(m[5])
        m=re.match(r'休息 (\S+) (\d+) 段 .*換掉 (\d+) 段',l)
        if m: r[side+' 休息換錯']=r.get(side+' 休息換錯',0)+int(m[3])
        m=re.match(r'(EC3D|ALEX|ALEXown) (\S+) (\d+)／(\d+)',l)
        if m: r[m[1]+' '+m[2]+' /'+m[4]]=int(m[3])
    return r
R={t:[read(p) for p in ([S+f'eval_{t}.txt'] if not os.path.exists(S+f'seed_eval_{t}_s1.txt') else [])+[S+f'seed_eval_{t}_s{k}.txt' for k in range(1,8)] if os.path.exists(p)] for t in sys.argv[1:]}
keys=list(next(iter(R.values()))[0])
print(' '*34,*[f'{t}（{len(v)}）'.ljust(26) for t,v in R.items()])
for k in keys: print(k.ljust(34-sum(ord(c)>255 for c in k)), *[(f"{st.mean([r.get(k,0) for r in v]):.1f}  [{' '.join(str(r.get(k,0)) for r in v)}]").ljust(30) for v in R.values()])
