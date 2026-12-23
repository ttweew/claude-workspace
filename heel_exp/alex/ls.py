# 列出公開雲端硬碟資料夾裡的檔案：python3 -I ls.py <資料夾代號> <輸出.tsv>
import sys,re,html,subprocess
fid,out=sys.argv[1:3]
t=subprocess.run(['curl','-sS','-m','90','-L','https://drive.google.com/embeddedfolderview?id='+fid+'#list'],capture_output=True).stdout.decode('utf-8','replace')
rows=[]
for m in re.finditer(r'<a href="([^"]+)"[^>]*>.*?<div class="flip-entry-title">([^<]*)</div>', t, re.S):
    u=html.unescape(m.group(1)); k=re.search(r'/folders/([\w-]+)|/file/d/([\w-]+)|[?&]id=([\w-]+)',u)
    rows.append((html.unescape(m.group(2)), 'dir' if '/folders/' in u else 'file', next(x for x in k.groups() if x)))
open(out,'w',encoding='utf-8').write('\n'.join('\t'.join(r) for r in rows)+'\n'); print(len(rows), rows[:4], rows[-2:])
