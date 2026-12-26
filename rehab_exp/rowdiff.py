import json,sys
def walk(a,b,p,out):
    if isinstance(a,dict) and isinstance(b,dict):
        for k in sorted(set(a)|set(b)):
            if k not in a or k not in b: out.append(p+'/'+k+(' 少了' if k not in b else ' 多了')); continue
            walk(a[k],b[k],p+'/'+str(k),out)
    elif isinstance(a,list) and isinstance(b,list):
        if len(a)!=len(b): out.append(f'{p} 長度 {len(a)} → {len(b)}')
        for i,(x,y) in enumerate(zip(a,b)): walk(x,y,p+'/'+str(i),out)
    elif a!=b: out.append(f'{p} {a} → {b}')
for i in range(1,len(sys.argv),2):
    out=[]; walk(json.load(open(sys.argv[i],encoding='utf8')),json.load(open(sys.argv[i+1],encoding='utf8')),'',out); print(sys.argv[i].split('/')[-1],len(out),'處'); print('\n'.join(out[:30]))
