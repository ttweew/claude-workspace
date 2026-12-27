# 每一格臉在哪裡：python3 -I facebox.py <錄製檔資料夾> <輸出> <清單>；[x, y, 半邊長（畫面高的比例）]，每秒 15 格
import json,sys,os,math
D,O,L=sys.argv[1:4]; os.makedirs(O,exist_ok=True)
for n in open(L).read().split():
    j=json.load(open(f'{D}/{n}_A.json')); w,h=j['meta']['videoWidth'],j['meta']['videoHeight']; fr=j['frames']; tor=[]
    for f in fr:
        l=f['landmarks']
        if l: tor.append(math.hypot((l[11][0]+l[12][0]-l[23][0]-l[24][0])/2*w,(l[11][1]+l[12][1]-l[23][1]-l[24][1])/2*h)/h)
    tor.sort(); r=0.4*tor[int(len(tor)*.9)]; out=[]; end=fr[-1]['t']; i=0; k=0
    while i*1000/15<=end+70:
        t=i*1000/15
        while k+1<len(fr) and abs(fr[k+1]['t']-t)<=abs(fr[k]['t']-t): k+=1
        l=fr[k]['landmarks']; out.append([round(sum(p[0] for p in l[:11])/11,4),round(sum(p[1] for p in l[:11])/11,4),round(r,4)] if l else None); i+=1
    json.dump(out,open(f'{O}/{n}.json','w')); print(n,len(out),'半邊長',round(r,3))
