# 任務卡裡引號的字，在網站的畫面（HTML、JS）裡找不找得到：找不到的可能是改過名字、組員會找不到按鈕
import re,sys,html,glob,os
root=sys.argv[1]
t=open(root+'/help.html',encoding='utf-8').read()
def strip(s): return html.unescape(re.sub(r'<[^>]+>','',re.sub(r'<!--.*?-->','',s,flags=re.S)))
main=strip(t[t.index('id="testdayTitle"'):t.index('id="checkTitle"') if 'id="checkTitle"' in t else t.index('檢查這支手機</h2>')])
words=[]
for m in re.finditer(r'「([^「」]{2,40})」',main):
    if m.group(1) not in words: words.append(m.group(1))
src={}
for f in [f for f in glob.glob(root+'/*.html')]+glob.glob(root+'/js/**/*.js',recursive=True):
    s=open(f,encoding='utf-8').read()
    src[os.path.relpath(f,root)]=strip(s) if f.endswith('.html') and not f.endswith('help.html') else s if f.endswith('.js') else ''
for w in words:
    hit=[f for f,s in src.items() if w in s]
    if not hit: print('找不到：',w)
print(len(words),'個引號')
