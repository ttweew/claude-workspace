import json,sys
base=json.load(open(sys.argv[1])); out=sys.argv[2]; n0=len(base['rows']); add=[]
for p in sys.argv[3:]:
    d=json.load(open(p)); assert d['features']==base['features']; add+=[r for r in d['rows'] if r[2]==5]
base['rows']+=add; json.dump(base,open(out,'w'),ensure_ascii=False,separators=(',',':')); print(n0,'+',len(add),'=',len(base['rows']))
