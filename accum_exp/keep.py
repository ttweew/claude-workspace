# 「不能變差的」那張表：五個種子的平均 → docs/activity.md 的 @@KEEP@@、PR 說明
import re,os,json,statistics as st,sys
R='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/'; X=R+'accum_exp/'
src=open(R+'split_exp/seedsum.py').read(); src=src[:src.index('R={t:')]
ns={'__name__':'x'}; exec(src,ns); read=ns['read']
def runs(t): return [read(f'{R}split_exp/seed_eval_{t}_s{k}.txt') for k in range(1,6)]
A,B=runs('obase'),runs('fin3'); assert len(A)==len(B)==5
def avg(v,k): x=st.mean(r[k] for r in v); return f'{x:.1f}'.removesuffix('.0')
def total(v,ks): x=st.mean(sum(r[k] for k in ks) for r in v); return f'{x:.1f}'.removesuffix('.0')
K=list(A[0]); find=lambda s: next(k for k in K if k.startswith(s))
rows=[]
for side,name in (('A','MediaPipe'),('B','YOLO')):
    ks=[find(f'{side} mmfit {w} 組') for w in ('深蹲','伏地挺身','弓箭步')]; rows.append((f'MM-Fit，自己開始數的：深蹲 64／伏地挺身 65／弓箭步 62 組（{name}）','／'.join(avg(A,k) for k in ks),'／'.join(avg(B,k) for k in ks)))
for side,name in (('A','MediaPipe'),('B','YOLO')):
    ks=[find(f'{side} mendeley {w} 組') for w in ('深蹲','伏地挺身')]; rows.append((f'Mendeley，自己開始數的：深蹲 150／伏地挺身 144 段（{name}）','／'.join(avg(A,k) for k in ks),'／'.join(avg(B,k) for k in ks)))
ks=[find('A 休息'),find('B 休息')]; rows.append(('組間休息，自己換成別的動作（兩種 AI 共 418 段）',total(A,ks),total(B,ks)))
ks=[k for k in K if k.startswith('EC3D')]; ks=[next(k for k in ks if w in k) for w in ('squat','lunge','plank')]; rows.append(('EC3D，有把握而且猜對：深蹲 141／弓箭步 127／棒式 101 段','／'.join(avg(A,k) for k in ks),'／'.join(avg(B,k) for k in ks)))
ks=[next(k for k in K if k.startswith('ALEXown '+w)) for w in ('squat','lunge')]; rows.append(('ALEX-GYM-1，網站自己的 AI 從影格算：深蹲 295／弓箭步 106 段','／'.join(avg(A,k) for k in ks),'／'.join(avg(B,k) for k in ks)))
ks=[next(k for k in K if k.startswith('ALEX '+w)) for w in ('squat','lunge')]; rows.append(('同一份，作者算好的骨架：深蹲 127／弓箭步 52 段','／'.join(avg(A,k) for k in ks),'／'.join(avg(B,k) for k in ks)))
def daily(t):
    o={}
    for s in range(1,6):
        for l in open(f'{X}daily_{t}_{s}.txt'):
            m=re.match(r'\s+(.+?) (\{.*?\}|0)/56',l)
            if m: o.setdefault(m[1],[]).append(sum(json.loads(m[2]).values()) if m[2]!='0' else 0)
    return {k:f'{st.mean(v):.0f}' for k,v in o.items()}
if os.path.exists(X+'daily_fin3_5.txt'):
    a,b=daily('obase'),daily('fin3'); ks=['繫鞋帶','一腳往前撿東西 2 次','坐下、站起來','手撐桌子休息','弓箭步拉筋不動']; rows.append(('模擬的人沒在運動卻自己開始數，每種 56 種放法：繫鞋帶／一腳往前撿東西／坐下再站起來／靠著桌子／弓箭步拉筋停住','／'.join(a[k] for k in ks),'／'.join(b[k] for k in ks)))
    print({k:(a[k],b[k]) for k in a})
t='| | 改之前 | 改之後 |\n|---|---|---|\n'+'\n'.join(f'| {a} | {b} | {c} |' for a,b,c in rows); print(t); open(X+'keep.md','w').write(t+'\n')
