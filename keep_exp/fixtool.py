import sys
p=sys.argv[1]; t=open(p,encoding='utf8').read()
a="""col = pg.evaluate("[...document.querySelectorAll('#squatTable tbody tr')].map(tr => tr.children[4].textContent)")"""
b="""col = pg.evaluate("(() => { const i = [...document.querySelectorAll('#squatTable thead th')].findIndex(c => c.textContent === '相似度'); return [...document.querySelectorAll('#squatTable tbody tr')].map(tr => tr.children[i].textContent); })()")   # 12/24 起多了「下-停-上」：照欄名找"""
assert t.count(a)==1; open(p,'w',encoding='utf8').write(t.replace(a,b))
