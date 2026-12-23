import json,sys,collections,statistics as st
for p in sys.argv[1:]:
    rows=[json.loads(l) for l in open(p)]
    g=collections.defaultdict(list)
    for r in rows:
        k='good' if '_good_' in r['f'] else 'bad' if '_bad_' in r['f'] else 'all'
        g[k].append(r)
    for k,v in g.items():
        for key in ('KA','up','AW'):
            x=sorted(r[key] for r in v if r[key] is not None)
            if len(x)<4: continue
            pc=lambda q: round(x[min(len(x)-1,int(len(x)*q))],2)
            print(p.split('/')[-1],k,len(v),key,'n',len(x),'1%',pc(.01),'5%',pc(.05),'25%',pc(.25),'50%',pc(.5),'75%',pc(.75),'95%',pc(.95),'99%',pc(.99), '低於0.8:',sum(y<0.8 for y in x),'低於0.7:',sum(y<0.7 for y in x),'高於1.6:',sum(y>1.6 for y in x))
