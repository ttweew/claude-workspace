import sys,struct,urllib.request,re
u,off,sz=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
def get(a,b): return urllib.request.urlopen(urllib.request.Request(u,headers={'Range':f'bytes={a}-{b}'}),timeout=60).read()
h=get(off,off+29); nl,xl=struct.unpack('<HH',h[26:30]); st=off+30+nl+xl; print('本地檔頭',h[:4],nl,xl)
p=st; end=st+sz
while p<end:
    b=get(p,p+15); n,t=struct.unpack('>I4s',b[:8]); n=struct.unpack('>Q',b[8:16])[0] if n==1 else n
    print(t,n)
    if t==b'moov':
        m=get(p,p+min(n,4000000)-1)
        for k in re.finditer(b'tkhd',m):
            q=m[k.start()+4:k.start()+4+92]; v=q[0]; mat=struct.unpack('>9i',q[40-0:76]) if v==0 else None; w,h2=struct.unpack('>II',q[76:84]) if v==0 else (0,0); print('tkhd',v,'矩陣',mat[:5] if mat else None,'大小',w/65536,h2/65536)
        for k in re.finditer(b'avc1|hvc1|hev1',m):
            q=m[k.start():k.start()+40]; print(q[:4],struct.unpack('>HH',q[28:32]))
        break
    p+=n
