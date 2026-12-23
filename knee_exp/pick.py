import json,statistics as st
L=lambda f:[json.loads(l) for l in open(f)]
for key in ('r1','r2'):
    print('==',key)
    E=[r for r in L('h_ec3d.jsonl') if r['f'] in ('Hugues','Isinsu')]
    for lab,name in ((1,'做對'),(3,'內夾'),(2,'太寬'),(4,'太淺'),(5,'前彎')):
        x=sorted(r[key] for r in E if r['label']==lab and r.get(key) is not None); n=sum(r['label']==lab for r in E)
        print('EC3D 選',name,n,'量到',len(x),'最低',x[:3],'中位',round(st.median(x),2),'最高',x[-3:])
    for f in ('h_mmA_pick.jsonl','h_mmB_pick.jsonl'):
        v=L(f); x=sorted(r[key] for r in v if r[key] is not None); print(f,len(v),'量到',len(x),'最低',x[:8],'1%',x[len(x)//100])
