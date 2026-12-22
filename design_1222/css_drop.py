# 從 css/style.css 拿掉只有首頁用的舊樣式（搬到 css/home.css 重寫）。整條規則的每個選擇器都符合才拿掉；緊接在前面的註解一起拿掉；空的 @media 也拿掉
import re,sys
p=sys.argv[1]; pat=re.compile(sys.argv[2]); t=open(p,encoding='utf-8').read()
def parse(s):
    """切成 [('comment'|'rule'|'at'|'space', text, head, inner)]"""
    out=[]; i=0
    while i<len(s):
        if s.startswith('/*',i):
            j=s.index('*/',i)+2; out.append(['comment',s[i:j]]); i=j; continue
        if s[i].isspace():
            j=i
            while j<len(s) and s[j].isspace(): j+=1
            out.append(['space',s[i:j]]); i=j; continue
        j=i; depth=0
        while True:
            if s.startswith('/*',j): j=s.index('*/',j)+2; continue
            if s[j]=='{': depth+=1
            elif s[j]=='}':
                depth-=1
                if depth==0: j+=1; break
            elif s[j]==';' and depth==0: j+=1; break
            j+=1
        body=s[i:j]; head=body[:body.index('{')].strip() if '{' in body else body
        out.append(['at' if head.startswith('@') else 'rule',body,head]); i=j
    return out
dropped=[]
def clean(s):
    items=parse(s); res=[]
    for it in items:
        if it[0]=='rule':
            sels=[x.strip() for x in re.sub(r'/\*.*?\*/','',it[2],flags=re.S).split(',')]
            if all(pat.match(x) for x in sels):
                dropped.append(it[2].replace('\n',' ')[:70])
                while res and res[-1][0] in ('space','comment'):
                    if res[-1][0]=='comment': res.pop(); break
                    res.pop()
                res.append(['space','\n']); continue
        if it[0]=='at' and it[2].startswith('@media'):
            a=it[1].index('{')+1; inner=clean(it[1][a:-1])
            if not any(x[0] in('rule','at') for x in parse(inner)):
                while res and res[-1][0] in ('space','comment'):
                    if res[-1][0]=='comment': res.pop(); break
                    res.pop()
                res.append(['space','\n']); continue
            it[1]=it[1][:a]+inner+'}'
        res.append(it)
    return ''.join(x[1] for x in res)
t=re.sub(r'\n{3,}','\n\n',clean(t)); open(p,'w',encoding='utf-8').write(t); print(len(dropped),'rules dropped'); print(' | '.join(dropped))
