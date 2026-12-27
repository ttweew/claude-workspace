# 把 Claude 文件讀回來的 JSON 變成看得懂的純文字（標題、段落、清單、表格），另外記每一段的 id
import json,re,sys
raw=json.load(open(sys.argv[1],encoding='utf-8'))
text=next(x['text'] for x in raw if x['text'].lstrip().startswith('{'))
d=json.JSONDecoder().raw_decode(text.lstrip())[0]['data']
xml=d['xml']; print('rev',d['rev'],'complete',d.get('complete'),'字元',len(xml),file=sys.stderr)
from html.parser import HTMLParser
out=[]
class P(HTMLParser):
    def __init__(s):
        super().__init__(convert_charrefs=True); s.stack=[]; s.buf=''; s.row=None; s.cell=None; s.prefix=''
    def flush(s,tail=''):
        t=re.sub(r'\s+',' ',s.buf).strip(); s.buf=''
        if t: out.append(s.prefix+t+tail)
        s.prefix=''
    def handle_starttag(s,tag,a):
        a=dict(a); s.stack.append(tag)
        if tag=='paragraph':
            if s.cell is None:
                h=a.get('heading')
                if h: s.prefix='\n'+'#'*int(h)+' '
                elif 'listitem' in s.stack: s.prefix='  '*(s.stack.count('list')-1)+'- '
        elif tag=='row': s.row=[]
        elif tag=='cell': s.cell=''
        elif tag in('embed','widget','image'): out.append('〔圖 '+a.get('ref','')+'〕')
        elif tag=='mention': s.handle_data('@'+a.get('label',''))
        elif tag=='date': s.handle_data(a.get('value',''))
    def handle_startendtag(s,tag,a): s.handle_starttag(tag,a); s.handle_endtag(tag)
    def handle_endtag(s,tag):
        while s.stack and s.stack.pop()!=tag: pass
        if tag=='paragraph':
            if s.cell is None: s.flush()
        elif tag=='cell': s.row.append(re.sub(r'\s+',' ',s.cell).strip()); s.cell=None
        elif tag=='row': out.append('| '+' | '.join(s.row)+' |'); s.row=None
    def handle_data(s,t):
        if s.cell is not None: s.cell+=t
        else: s.buf+=t
P().feed(xml)
print('\n'.join(out))
