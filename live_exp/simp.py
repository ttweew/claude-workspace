# 找不是台灣常用字的字（轉不成 Big5 的漢字，大多是簡體）
import sys,re
for p in sys.argv[1:]:
    t=open(p,encoding='utf-8').read()
    for i,l in enumerate(t.split('\n'),1):
        bad={c for c in l if '\u4e00'<=c<='\u9fff' and not c.encode('cp950','ignore')}
        if bad: print(p.split('/')[-1],i,''.join(sorted(bad)),'…'+l[max(0,l.index(next(iter(bad)))-12):][:40])
