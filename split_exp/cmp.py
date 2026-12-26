import json,sys
S='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad'
rows=json.load(open(sys.argv[1])); F=rows['features'] if isinstance(rows['features'],list) else None
win=[w for w in json.load(open(S+'/split_exp/win_5.json')) if w['person']%2]
def q(v,u):
    v=sorted(x for x in v if x is not None); return v[round((len(v)-1)*u)] if v else None
def f3(v): return '/'.join('-' if x is None else (f'{x:.0f}' if abs(x)>=10 else f'{x:.2f}') for x in v)
G={}
for v in ('side','half','front'): G['真人'+v]=[[w['x'][f] for f in F] for w in win if w['view']==v]
G['split真人']=[r[4:] for r in rows['rows'] if r[2]==4]
sim=[r for r in rows['rows'] if r[0]=='z' and r[3]==4]
G['sim弓箭步']=[r[4:] for r in sim[:-int(sys.argv[2])]] if len(sys.argv)>2 else [r[4:] for r in sim]
if len(sys.argv)>2: G['sim分腿蹲']=[r[4:] for r in sim[-int(sys.argv[2]):]]
G['set弓箭步']=[r[4:] for r in rows['rows'] if r[2]==0 and r[3]==4]
G['rest休息']=[r[4:] for r in rows['rows'] if r[2]==1]
print('段數',{k:len(v) for k,v in G.items()}); print('特徵'.ljust(12),*[k.ljust(15) for k in G])
for i,f in enumerate(F): print(f.ljust(12),*[f3([q([x[i] for x in v],u) for u in (.1,.5,.9)]).ljust(16) for v in G.values()])
