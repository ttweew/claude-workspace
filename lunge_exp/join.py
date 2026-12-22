import re, sys
for s in 'AB':
    r=[l for l in open(f'{sys.argv[1]}r_{s}.txt',encoding='utf-8') if '多數' in l]; g=[l for l in open(f'{sys.argv[1]}_{s}.txt',encoding='utf-8') if '差' in l]
    for a,b in zip(r,g):
        n=re.search(r'多數 (\d+)',a).group(1); m=re.match(r'\w (\S+) 多(\d+) 差(\d+)　(\{.*?\})(.*)',b); print(s,'休息多數',n.rjust(3),' 組',m.group(1),'多',m.group(2),'差',m.group(3).rjust(2),m.group(4).replace('"',''),m.group(5)[:120] if len(sys.argv)>2 else '')
