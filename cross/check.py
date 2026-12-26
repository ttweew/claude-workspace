import re,glob,html
S='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad'; R=S+'/wt_readme'
norm=lambda t: re.sub(r'(?<=\d),(?=\d{3})','',t.replace('/', '／').replace('％','%'))
def strip(h): return html.unescape(re.sub(r'<[^>]+>',' ',re.sub(r'<style[\s\S]*?</style>|<svg[\s\S]*?</svg>',' ',h)))
src={'書面報告':open(S+'/cross/draft.md',encoding='utf8').read(),'問答':open(S+'/cross/qa.md',encoding='utf8').read()}
order=__import__('json').load(open(S+'/deck_final/project/deck.json'))['order']
src['簡報']='\n'.join(f'[{n}] '+strip(open(f'{S}/deck_final/project/slides/{n}.html',encoding='utf8').read()).replace('\n',' ') for n in order)
docs=norm('\n'.join(open(f,encoding='utf8').read() for f in glob.glob(R+'/docs/*.md')+[R+'/CLAUDE.md'])+strip(open(R+'/results.html',encoding='utf8').read())+strip(open(R+'/help.html',encoding='utf8').read()))
frac=lambda t:[(m.group(0).replace(' ',''),m.start()) for m in re.finditer(r'\d+(?:\.\d+)? ?／ ?\d+',t)]
pct=lambda t:[(m.group(0),m.start()) for m in re.finditer(r'\d+(?:\.\d+)?%',t)]
have=set(x for x,_ in frac(docs))|set(x for x,_ in pct(docs))
for name,t in src.items():
    t=norm(t); seen={}
    for x,i in frac(t)+pct(t):
        if re.match(r'^(1|10|11|12)／\d{1,2}$',x) : continue      # 日期
        if x not in have: seen.setdefault(x,[]).append(re.sub(r'\s+',' ',t[max(0,i-34):i+len(x)+16]))
    print(f'== {name}：分數、百分比 {len(set(x for x,_ in frac(t)+pct(t)))} 種，專案文件裡找不到 {len(seen)} 種')
    for x,c in seen.items(): print('  ',x,'｜',c[0])
print('\n—— 帶單位的數字（專案文件裡沒有同一個數字加同一個單位）——')
U='下|段|組|人|位|公分|公尺|秒|張|項|篇|°|度|分|倍|格|種|次|年|歲|MB|KB|支|部|集|個點|棵'
cn=lambda t:[(m.group(1)+m.group(2).replace('度','°'),m.start()) for m in re.finditer(r'(?<![\d.])(\d+(?:\.\d+)?) ?('+U+r')',t)]
hv=set(x for x,_ in cn(docs))
for name,t in src.items():
    t=norm(t); seen={}
    for x,i in cn(t):
        n=float(re.match(r'[\d.]+',x).group(0))
        if x not in hv and n>=3: seen.setdefault(x,[]).append(re.sub(r'\s+',' ',t[max(0,i-30):i+len(x)+18]))
    print(f'== {name}：找不到 {len(seen)} 種')
    for x,c in seen.items(): print('  ',x,'｜',c[0])
print('\n—— 百分比後面跟著幾分之幾的，算一次 ——')
bad=0; n=0
for name,t in src.items():
    t=norm(t)
    for m in list(re.finditer(r'(\d+(?:\.\d+)?)%（(\d+) ?／ ?(\d+)',t))+list(re.finditer(r'(\d+) ?／ ?(\d+)[ 段組下次種張人位]*[|（ ]+(\d+(?:\.\d+)?)%',t)):
        g=[float(x) for x in m.groups()]; p,a,b=(g if '%（' in m.group(0) else (g[2],g[0],g[1])); n+=1
        if b and abs(a/b*100-p)>0.06 and round(a/b*100)!=p: bad+=1; print('  對不起來',name,m.group(0))
print('算了',n,'個，對不起來',bad)
