# 報告初稿裡的每一個數字，在專案的文件裡找不找得到；找不到的列出來，自己看
import re,sys,glob,unicodedata
txt=open(sys.argv[1],encoding='utf-8').read()
txt=txt.split('## 參考文獻')[0]
txt=re.sub(r'\{[^}]*\}\s*$','',txt,flags=re.M)      # 去掉 block id
txt=re.sub(r'id=\.\d+','',txt); txt=re.sub(r'<table[^>]*>','',txt)
src=''.join(open(f,encoding='utf-8').read() for f in glob.glob(sys.argv[2]+'/*.md'))
norm=lambda s: re.sub(r'(?<=\d),(?=\d{3})','',unicodedata.normalize('NFKC',s))
srcn=norm(src)
nums=set(re.findall(r'(?<![\d.])\d+(?:\.\d+)?(?![\d.]*\d)',srcn))
miss={}
for line in txt.split('\n'):
    l=re.sub(r'\[\d+\]','',norm(line))
    for m in re.finditer(r'(?<![\d.])\d+(?:\.\d+)?(?![\d.]*\d)',l):
        n=m.group(0)
        if n not in nums: miss.setdefault(n,[]).append(l[max(0,m.start()-24):m.end()+18].strip())
for k,v in sorted(miss.items(),key=lambda x:float(x[0])): print(k,'|',' ／ '.join(v[:3]))
print('不在文件裡的數字',len(miss))
# k／n 這種一對一對的，也要整對找得到
pairs=set(re.findall(r'(\d+)\s*/\s*(\d+)',srcn))
bad=[]
for line in txt.split('\n'):
    l=re.sub(r'\[\d+\]','',norm(line))
    for m in re.finditer(r'(\d+)\s*/\s*(\d+)(?!\d)',l):
        if m.groups() not in pairs: bad.append((m.group(0),l[max(0,m.start()-30):m.end()+10].strip()))
print('找不到的一對一對',bad[:40])
