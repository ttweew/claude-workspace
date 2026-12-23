import json,collections
L=lambda f:[json.loads(l) for l in open(f)]
def show(name,v,who):
    m=[r for r in v if r.get('both') is not None]; hit=[r for r in m if r['both']<1]
    print('%-34s 數到 %4d 量得到 %4d 報內夾 %3d  %s'%(name,len(v),len(m),len(hit),dict(collections.Counter(who(r) for r in hit).most_common(5))))
E=[r for r in L('h_ec3d.jsonl') if r.get('found')]
for who,title in ((('Hugues','Isinsu'),'選'),(('Sena','Vidit'),'考')):
    for lab,name in ((1,'做對'),(3,'內夾'),(2,'腳太寬'),(4,'太淺'),(5,'前彎'),(10,'?')):
        for yaw in (0,30):
            v=[r for r in E if r['f'] in who and r['label']==lab and r['yaw']==yaw]
            if v: show('EC3D %s %s 偏%d°'%(title,name,yaw),v,lambda r:r['f'])
show('MM-Fit 選 MediaPipe',L('h_mmA_pick.jsonl'),lambda r:r['f'][:3]); show('MM-Fit 選 YOLO',L('h_mmB_pick.jsonl'),lambda r:r['f'][:3])
show('MM-Fit 考 MediaPipe',L('h_mmA_test.jsonl'),lambda r:r['f'][:3]); show('MM-Fit 考 YOLO',L('h_mmB_test.jsonl'),lambda r:r['f'][:3])
for f,n in (('h_menA.jsonl','MediaPipe'),('h_menB.jsonl','YOLO')):
    for k in ('good','bad'): show('Mendeley %s %s'%(k,n),[r for r in L(f) if '_%s_'%k in r['f']],lambda r:r['f'][8:11])
for k in ('Standard','Shallow'): show('Zenodo '+k,[r for r in L('h_zen.jsonl') if k in r['f']],lambda r:r['f'][:3])
