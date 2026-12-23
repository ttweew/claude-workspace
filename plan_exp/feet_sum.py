import json,sys
v=[x for f in sys.argv[2:] for l in open(f) if l.startswith('[') for x in json.loads(l)]
d=sorted(x[0] for x in v); q=lambda p:d[min(len(d)-1,int(p*len(d)))]
print(sys.argv[1],len(d),'1%%%.2f 5%%%.2f 10%%%.2f 中位數%.2f 90%%%.2f 95%%%.2f 99%%%.2f'%tuple(q(p) for p in (.01,.05,.1,.5,.9,.95,.99)),'｜小於','  '.join('%.2f:%.0f%%'%(t,100*sum(x<t for x in d)/len(d)) for t in (.1,.15,.2,.25,.3,.35,.4)))
