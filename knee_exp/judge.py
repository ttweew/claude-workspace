import json,statistics as st,collections,sys
T=float(sys.argv[1]) if len(sys.argv)>1 else 0.9
L=lambda f:[json.loads(l) for l in open(f)]
E=L('h_ec3d.jsonl')
for yaw in (0,15,30):
    for lab,name in ((1,'做對'),(3,'內夾'),(2,'太寬'),(4,'太淺'),(5,'前彎'),(10,'?')):
        v=[r for r in E if r['yaw']==yaw and r['label']==lab and r['f'] in ('Sena','Vidit') and r.get('held') is not None]
        if v: x=[r['held'] for r in v]; print('EC3D 考 偏%2d°'%yaw,name,'報',sum(a<T for a in x),'/',len(x),'範圍',min(x),max(x))
for f in ('h_mmA_test.jsonl','h_mmB_test.jsonl'):
    v=L(f); x=[r['held'] for r in v if r['held'] is not None]; print(f,'全部',len(v),'量得到',len(x),'報',sum(a<T for a in x), '最低',sorted(x)[:4])
for f in ('h_menA.jsonl','h_menB.jsonl'):
    v=L(f)
    for k in ('good','bad'):
        x=[(r['held'],r['f'][8:11],r['seen']) for r in v if '_%s_'%k in r['f'] and r['held'] is not None]
        hit=[a for a in x if a[0]<T]; print(f,k,sum('_%s_'%k in r['f'] for r in v),'量得到',len(x),'報',len(hit),collections.Counter(a[1] for a in hit).most_common(8))
v=L('h_zen.jsonl')
for k in ('Standard','Shallow','GoodMorning'):
    x=[(r['held'],r['f'][:3]) for r in v if k in r['f'] and r['held'] is not None]; hit=[a for a in x if a[0]<T]
    if x: print('Zenodo',k,sum(k in r['f'] for r in v),'量得到',len(x),'報',len(hit),collections.Counter(a[1] for a in hit).most_common(6),'5%',sorted(x)[len(x)//20][0])
