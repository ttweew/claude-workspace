# 在讀回來的文件裡找一句話：印出那一段的標籤和完整 id（.90 補上前面那一組）
import json,re,sys
raw=json.load(open(sys.argv[1],encoding='utf-8'))
text=next(x['text'] for x in raw if x['text'].lstrip().startswith('{'))
xml=json.JSONDecoder().raw_decode(text.lstrip())[0]['data']['xml']
pre=''; stack=[]; pos=0; hits=[]
marks=[]
for m in re.finditer(r"<(/?)([A-Za-z]+)([^>]*?)(/?)>",xml):
    close,tag,attr,selfc=m.groups()
    if close:
        while stack and stack[-1][0]!=tag: stack.pop()
        if stack: stack.pop()
        continue
    i=re.search(r"\bid='([^']+)'",attr); bid=''
    if i:
        v=i.group(1)
        if v.startswith('.'): bid=pre+v
        else: pre=v.rsplit('.',1)[0]; bid=v
    marks.append((m.start(),tag,bid,attr,list(stack)))
    if not selfc: stack.append((tag,bid))
for q in sys.argv[2:]:
    for k in [x.start() for x in re.finditer(re.escape(q),xml)]:
        last=[x for x in marks if x[0]<k][-1]
        chain=[f'{t}#{b}' for t,b in last[4]]+[f'{last[1]}#{last[2]}']
        print(q[:20],'→',' > '.join(c for c in chain if not c.startswith('doc')), '|', re.sub(r'<[^>]+>','',xml[k:k+120])[:60])
