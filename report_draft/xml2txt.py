# 文件 XML → 好讀的文字：標題前面加 #，表格一列一行，每段附 block id
import sys,re,html
import xml.etree.ElementTree as ET
x=open(sys.argv[1],encoding='utf-8').read()
root=ET.fromstring(x)
def inl(e):
    out=e.text or ''
    for c in e:
        t=c.tag
        s=inl(c)
        if t=='bold': s='**'+s+'**'
        elif t=='italic': s='*'+s+'*'
        elif t in('math','inline_math','equation','formula'): s='$'+(c.get('latex') or c.get('tex') or c.get('value') or s)+'$'
        elif t=='link': s='['+s+']('+(c.get('href') or c.get('url') or '')+')'
        elif t=='date': s=c.get('value') or ''
        elif t=='mention': s='@'+(c.get('name') or '')
        out+=s+(c.tail or '')
    return out
def show(e,ind=''):
    t=e.tag
    if t=='doc':
        for c in e: show(c,ind)
    elif t=='paragraph':
        h=e.get('heading'); print(ind+(('#'*int(h)+' ') if h else '')+inl(e)+'   {'+e.get('id','')+'}')
    elif t=='table':
        print(ind+'<table '+e.get('id','')+' '+(e.get('caption') or '')+'>')
        for r in e:
            if r.tag=='row':
                print(ind+'| '+' | '.join(' / '.join(inl(p) for p in c) for c in r)+' |')
    elif t in('list','list_item','item','bullet_list','ordered_list','figure','quote','callout','columns','column'):
        print(ind+'<'+t+' '+e.get('id','')+' '+' '.join(f'{k}={v}' for k,v in e.attrib.items() if k not in('id','h','rev'))+'>')
        for c in e: show(c,ind+'  ')
    else:
        print(ind+'<'+t+' '+' '.join(f'{k}={v}' for k,v in e.attrib.items() if k not in('h','rev'))+'>',inl(e))
show(root)
