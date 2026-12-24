# Claude 文件的 XML → 一行一段的文字（附 block id），方便校對
import json,sys,re,html
raw=open(sys.argv[1],encoding='utf-8').read()
d=json.loads(raw[raw.find('{'):])
x=d['data']['xml']
open(sys.argv[2],'w',encoding='utf-8').write(x)
print('rev',d.get('rev'),'xml',len(x))
