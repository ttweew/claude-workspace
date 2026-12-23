# 下載要用的影格（公開雲端硬碟）：python3 -I get.py <標籤.json> <squat.tsv> <資料夾>
import sys,json,os,subprocess,concurrent.futures as cf,time
L=json.load(open(sys.argv[1]))[1:]; F={}
for l in open(sys.argv[2],encoding='utf-8'):
    n,k,i=l.rstrip('\n').split('\t'); F[n]=i
D=sys.argv[3]; os.makedirs(D,exist_ok=True); todo=[]
for r in L:
    names=[f"{r[1]}_idx_{r[2]}_{j}.jpg" for j in range(1,17)]
    if all(n in F for n in names): todo+=[n for n in names if not (os.path.exists(f"{D}/{n}") and os.path.getsize(f"{D}/{n}")>5000)]
def get(n):
    # 縮成 540 寬存起來：網站的鏡頭也是 480～640 寬，不用留原圖
    t=f"{D}/{n}.part"; subprocess.run(['curl','-sS','-m','40','-L','-o',t,f"https://drive.usercontent.google.com/download?id={F[n]}&export=download"],capture_output=True)
    ok=os.path.exists(t) and os.path.getsize(t)>5000 and open(t,'rb').read(2)==b'\xff\xd8'
    if ok: subprocess.run(['ffmpeg','-loglevel','error','-y','-i',t,'-vf','scale=540:-2','-q:v','3',f"{D}/{n}"],capture_output=True)
    if os.path.exists(t): os.remove(t)
    return ok
t0=time.time(); lim=float(sys.argv[4]) if len(sys.argv)>4 else 100; bad=0; done=0
with cf.ThreadPoolExecutor(8) as ex:
    it=iter(todo); fs=set()
    for n in it:
        fs.add(ex.submit(get,n))
        if len(fs)>=16:
            d,fs=cf.wait(fs,return_when=cf.FIRST_COMPLETED); done+=len(d); bad+=sum(not x.result() for x in d)
        if time.time()-t0>lim or bad>20: break
    for x in cf.as_completed(fs): done+=1; bad+=not x.result()
print('要',len(todo),'這次',done,'失敗',bad,round(time.time()-t0),'秒')
