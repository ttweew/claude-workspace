import json,sys
R=[json.loads(l) for f in sys.argv[2:] for l in open(f) if l.startswith('{')]
s=lambda k:sum(r[k] for r in R); w=sorted(x for r in R for x in r['waits'] if x is not None)
print(sys.argv[1],'n',s('n'),'馬上',round(s('none'),1),'新',round(s('ready'),1),'等6秒',round(s('prep'),1),('開始前等 中位數 %d 90%% %d'%(w[len(w)//2],w[int(len(w)*.9)]) if w else ''),[x for r in R for x in r['list']][:14])
