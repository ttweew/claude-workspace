import json,sys,statistics as st,collections as C
def load(p): 
    R=[]
    for i in range(4): R+=json.load(open(f'{p}_{i}.json'))
    return R
names={'squat':'深蹲','pushup':'伏地挺身','lunge':'弓箭步','plank':'棒式'}
for p in sys.argv[1:]:
    R=load(p); print('#####',p)
    for side in 'AB':
        print('==','MediaPipe' if side=='A' else 'YOLO')
        for src in ['mmfit','mendeley']:
            for lab in ['squat','pushup','lunge']:
                rs=[r for r in R if r['src']==src and r['side']==side and r['label']==lab]
                if not rs: continue
                first=[r['switches'][0] if r['switches'] else None for r in rs]
                ok=[r for r,f in zip(rs,first) if f and f[1]==lab]; bad=C.Counter(f[1] for f in first if f and f[1]!=lab); t=sorted(r['switches'][0][0]-r['start'] for r in ok)
                got=[sum(n for w,n in r['parts'] if w==lab) for r in rs]; other=sum(n for r in rs for w,n in r['parts'] if w!=lab); more=sum(len(r['switches'])>1 for r in rs)
                truth=[r['n'] if r.get('n') else r['hand'] for r in rs]
                print(f"{src} {names[lab]:5s} 段{len(rs):4d} 自己開始數對的 {len(ok):3d}  先認錯 {dict(bad)}  幾秒(中位/九成) {t[len(t)//2] if t else '-'}/{t[int(len(t)*.9)] if t else '-'}  數到 {sum(got)}/{sum(truth)}  次數一樣 {sum(g==n for g,n in zip(got,truth))}（自己選 {sum(r['hand']==n for r,n in zip(rs,truth))}） 算到別的動作 {other} 下  中途又換 {more}")
        rest=[r for r in R if r['src']=='rest' and r['side']==side]
        for lab in ['squat','pushup']:
            rs=[r for r in rest if r['label']==lab]; sw=[(r['name'],[s for s in r['switches'] if r['span'][0]<=s[0]<=r['span'][1]+1]) for r in rs]
            wrong=[(n,s) for n,s in sw if s]; mins=sum(r['span'][1]-r['span'][0] for r in rs)/60
            print(f"休息 {names[lab]} {len(rs)} 段 {mins:.0f} 分鐘：換掉 {len(wrong)} 段", dict(C.Counter(s[0][1] for n,s in wrong)))
