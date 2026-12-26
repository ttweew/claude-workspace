import sys,struct,urllib.request
u,size=sys.argv[1],int(sys.argv[2])
def get(a,b): return urllib.request.urlopen(urllib.request.Request(u,headers={'Range':f'bytes={a}-{b}'}),timeout=60).read()
tail=get(size-200000,size-1); base=size-len(tail)
e=tail.rfind(b'PK\x05\x06'); n,cs,co=struct.unpack('<HII',tail[e+10:e+20])
z=tail.rfind(b'PK\x06\x06')
if z>=0: n,=struct.unpack('<Q',tail[z+32:z+40]); cs,co=struct.unpack('<QQ',tail[z+40:z+56])
cd=tail[co-base:] if co>=base else get(co,co+cs); i=0
while cd[i:i+4]==b'PK\x01\x02':
    comp=struct.unpack('<H',cd[i+10:i+12])[0]; csz,usz,nl,xl,cl=struct.unpack('<IIHHH',cd[i+20:i+34]); off=struct.unpack('<I',cd[i+42:i+46])[0]; name=cd[i+46:i+46+nl].decode('utf-8','replace'); x=cd[i+46+nl:i+46+nl+xl]
    j=0
    while j+4<=len(x):
        t,l=struct.unpack('<HH',x[j:j+4])
        if t==1:
            v=list(struct.unpack('<'+'Q'*(l//8),x[j+4:j+4+l]))
            if usz==0xffffffff: usz=v.pop(0)
            if csz==0xffffffff: csz=v.pop(0)
            if off==0xffffffff: off=v.pop(0)
        j+=4+l
    print(comp,csz,off,name); i+=46+nl+xl+cl
