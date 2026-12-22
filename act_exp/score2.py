import json,sys,collections as C
R=[]
for f in sys.argv[1].split(','): R+=json.load(open(f))
brief=len(sys.argv)>2
def stat(rs,name):
    n=hit=sh=maj=m=0; asx=C.Counter()
    for r in rs:
        w=[x for x in r['rows'] if x['in'] and x['g']]; lab=[(x.get('m') if r['src'] in('fire','sim') else r['label']) for x in w]
        q=[(x,l) for x,l in zip(w,lab) if l]
        if not q: continue
        m+=1; n+=len(q); hit+=sum(x['g']==l for x,l in q); sh+=sum(x['g']==l and x['c']>=.6 for x,l in q)
        for x,l in q:
            if x['g']!=l and x['c']>=.6: asx[x['g']]+=1
        if r['src'] not in('fire','sim'):
            c=C.Counter(x['g'] for x,l in q if x['c']>=.6); maj+=bool(c) and c.most_common(1)[0][0]==r['label']
    if m: print(f"{name:30s} 段{m:4d} 窗{n:6d} 對 {hit/n*100:5.1f}% 有把握且對 {sh/n*100:5.1f}% 整段 {maj:3d}/{m:<3d} 有把握但錯 {dict(asx.most_common(3))}")
for side in 'AB':
    S=[r for r in R if r['side']==side]; print('==','MediaPipe' if side=='A' else 'YOLO')
    for src in ['mmfit','mendeley','ec3d','alex','fire']:
        for lab in ['squat','pushup','lunge','plank','mix']:
            rs=[r for r in S if r['src']==src and r['label']==lab]
            if rs:
                stat(rs,f'{src} {lab}')
                if src=='mmfit' : stat([r for r in rs if r['who'] in('w00','w05','w12','w13','w20')],'   沒看過的 5 段錄影')
                if not brief and src!='fire':
                    for v in ['side','oblique','front']: stat([r for r in rs if r['view']==v],'   '+v)
    for l in ['stand','squat','pushup','plank','lunge']:
        rs=[{**r,'rows':[x for x in r['rows'] if x.get('m')==l]} for r in S if r['src']=='sim']; stat(rs,'sim '+l)
    for ex in ['squat','pushup']:
        s=C.Counter(); n=0
        for r in S:
            if r['src']=='rest' and r['ex']==ex:
                for x in r['rows']:
                    if x['in'] and x['g']: n+=1; s[x['g'] if x['c']>=.6 else '不確定']+=1
        if n: print(f'rest {ex}: 窗 {n}', {k:f'{v/n*100:.1f}%' for k,v in s.most_common()})
