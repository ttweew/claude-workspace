# 不用整個下載，只抓 zip 最後面的目錄：ziplist.py <網址> <大小> [篩選]
import sys,struct,urllib.request,re
u,size=sys.argv[1],int(sys.argv[2]); pat=re.compile(sys.argv[3]) if len(sys.argv)>3 else None
def get(a,b): return urllib.request.urlopen(urllib.request.Request(u,headers={'Range':f'bytes={a}-{b}'}),timeout=60).read()
tail=get(max(0,size-400000),size-1); e=tail.rfind(b'PK\x05\x06'); n,cs,co=struct.unpack('<HII',tail[e+10:e+20])
cd=tail[co-(size-len(tail)):] if co>=size-len(tail) else get(co,co+cs)
i=0; k=0
while cd[i:i+4]==b'PK\x01\x02':
    m,flag,_,_,_,csz,usz,nl,xl,cl=struct.unpack('<HHHHIIIHHH',cd[i+8:i+34][:0]+cd[i+10:i+12]+cd[i+8:i+10]+cd[i+12:i+14]+cd[i+14:i+16]+cd[i+16:i+20]+cd[i+20:i+24]+cd[i+24:i+28]+cd[i+28:i+30]+cd[i+30:i+32]+cd[i+32:i+34]); off=struct.unpack('<I',cd[i+42:i+46])[0]
    name=cd[i+46:i+46+nl].decode('utf-8' if struct.unpack('<H',cd[i+8:i+10])[0]&0x800 else 'gbk','replace')
    if not pat or pat.search(name): print(usz,off,name); k+=1
    i+=46+nl+xl+cl
print(n,'個檔案，列出',k)
