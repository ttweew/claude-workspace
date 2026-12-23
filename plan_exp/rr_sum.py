import json,sys
R=[json.loads(l) for f in sys.argv[2:] for l in open(f) if l.startswith('{')]
s=lambda k:sum(r[k] for r in R)
print(sys.argv[1],'段',s('n'),'分鐘 %.1f'%(s('sec')/60),'新 %.1f 等6秒 %.1f 馬上 %.1f'%(s('ready'),s('prep'),s('none')),[x for r in R for x in r['list']][:12])
