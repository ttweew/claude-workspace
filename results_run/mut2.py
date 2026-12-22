import subprocess
cases=[('css/results.css','    width: calc(var(--v) * 1%);','    width: calc(var(--v) * 0.9%);'),
('css/results.css','- 2 * var(--gap)) * 50 / 70);','- 2 * var(--gap)) * 45 / 70);'),
('css/results.css','    left: calc((var(--from) - 40) / 70 * 100%);','    left: calc((var(--from) - 30) / 70 * 100%);'),
('css/results.css','    .deg-plot { --name: 0em; --value: 0em; --gap: 0px; }\n',''),
('css/results.css','.bar, .bar > span, .deg-half, .deg-dot { -webkit-print-color-adjust: exact; print-color-adjust: exact; }',''),
('css/results.css','        --text: #16181A;\n',''),
('css/results.css','    .site-nav, .skip-link, .results .toc, .results footer, .results .screen-only { display: none; }\n',''),
('css/results.css','    #depth { break-before: page; }\n','')]
bad=0
for f,a,b in cases:
    t=open(f,encoding='utf-8').read(); assert t.count(a)==1,(t.count(a),a)
    open(f,'w',encoding='utf-8').write(t.replace(a,b))
    r=subprocess.run(['nice','-n','10','node','--test','tests/browser/results.test.mjs'],capture_output=True,text=True)
    open(f,'w',encoding='utf-8').write(t); ok=r.returncode!=0; bad+=not ok
    print('抓到' if ok else '沒抓到!!',a.strip()[:60])
print('沒抓到的',bad)
