# 把動捕投影到影片的關節點畫在影片上（只看標準答案對不對、時間對不對，不看網站）；人臉打馬賽克
import numpy as np, subprocess, sys, io
from PIL import Image, ImageDraw
D=sys.argv[1]; out=sys.argv[2]
J={n.split(':')[1].strip():int(n.split(':')[0]) for n in open(D+'/raw/joints_names.txt') if ':' in n}
BONES=[('LeftUpLeg','LeftLeg'),('LeftLeg','LeftFoot'),('LeftFoot','LeftToeBase'),('RightUpLeg','RightLeg'),('RightLeg','RightFoot'),('RightFoot','RightToeBase'),('Hips','Neck'),('LeftArm','LeftForeArm'),('LeftForeArm','LeftHand'),('RightArm','RightForeArm'),('RightForeArm','RightHand')]
shots=[('Ex6','PM_008',18,[100,160,220]),('Ex6','PM_029',18,[70,130,1300]),('Ex5','PM_021',18,[140,200,260]),('Ex5','PM_104',18,[60,120,1000])]
W,H=270,480; sheet=Image.new('RGB',(W*6,H*2)); k=0
for ex,v,cam,fs in shots:
    f=f'{D}/videos/{ex}/{v}-Camera{cam}-30fps'+('-transposed' if cam==18 else '')+'.mp4'; p=np.load(f'{D}/npy2/{ex}/{v}-c{cam}-30fps.npy',allow_pickle=False)
    for n in fs:
        raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',f"select='eq(n,{n})'",'-frames:v','1','-f','image2pipe','-c:v','png','-'],capture_output=True).stdout
        im=Image.open(io.BytesIO(raw)).convert('RGB'); d=ImageDraw.Draw(im); q=p[n]
        hx,hy=q[J['Head']]; r=110; box=tuple(int(t) for t in (max(0,hx-r),max(0,hy-r*1.4),min(im.width,hx+r),min(im.height,hy+r*.8)))
        if box[2]>box[0] and box[3]>box[1]: im.paste(im.crop(box).resize((6,6)).resize((box[2]-box[0],box[3]-box[1]),Image.NEAREST),box)
        for a,b in BONES: d.line([tuple(q[J[a]]),tuple(q[J[b]])],fill=(60,255,120) if 'Left' in a else (255,160,40),width=9)
        sheet.paste(im.resize((W,H)),((k%6)*W,(k//6)*H)); k+=1
sheet.save(out)
