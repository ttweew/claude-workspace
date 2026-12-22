import subprocess,sys
cases=[('results.html','--v:98.6"','--v:98.9"'),('results.html','<span class="ratio">63／64 組','<span class="ratio">62／64 組'),('results.html','75.5%</span>','76.5%</span>'),
('results.html','740／855 下</span>','741／855 下</span>'),('results.html','<span class="ratio">196 下','<span class="ratio">197 下'),('results.html','--at:57"','--at:58"'),('results.html','>93°</span>','>92°</span>'),
('results.html','召回率 70.7%','召回率 71.7%'),('results.html','209 下剩 43 下','209 下剩 34 下'),('results.html','<li><a href="#depth">蹲多深（問老師）</a></li>\n',''),
('docs/public-data.md','| 155／209 下 |','| 156／209 下 |'),('docs/public-data.md','| 14 下 | 4 下 |','| 14 下 | 5 下 |'),('docs/public-data.md','| 72° | 93° | 98° |','| 73° | 93° | 98° |'),
('js/analysis/squat.js','GOOD: 90,','GOOD: 80,'),('results.html','（<a href="https://zenodo.org/records/7672767" target="_blank" rel="noopener">影片，CC BY 4.0</a>）','')]
bad=0
for f,a,b in cases:
    t=open(f,encoding='utf-8').read(); assert a in t,(f,a)
    open(f,'w',encoding='utf-8').write(t.replace(a,b,1))
    r=subprocess.run(['node','--test','tests/results.test.mjs'],capture_output=True,text=True)
    open(f,'w',encoding='utf-8').write(t)
    ok=r.returncode!=0; bad+=not ok; print('抓到' if ok else '沒抓到!!', f, a[:40].replace('\n',' '),'→',b[:30].replace('\n',' '))
print('沒抓到的', bad)
