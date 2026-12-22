# Mendeley：舊的算法和純屁股差 1 下以內的，當作標準（兩個不同算法講好的）：python3 mtruth.py <檔> …
import re, sys
for f in sys.argv[1:]:
    n=ok=near=0; d=[]
    for l in open(f, encoding='utf-8'):
        m=re.match(r'(\S+ \S+) 正面 (\S*)\s+斜 (\S*)\s+側 (\S*)',l)
        if not m: continue
        for k,v in (('正',m[2]),('斜',m[3])):
            if v.count('/')!=2: continue
            a,b,c=map(int,v.split('/'))
            if abs(b-c)>1 or max(b,c)<3: continue
            n+=1; e=min(a-b,a-c,key=abs); ok+= e==0; near+=abs(e)<=1
            if abs(e)>1: d.append(f"{m[1][8:]}{k}{a}/{b}/{c}")
    print(f, f'講好的 {n} 段：一樣 {ok}、差 1 內 {near}；', ' '.join(d))
