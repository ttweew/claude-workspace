# 把差最多、差一般的幾個畫出來看（綠：人工標的；橘：網站的 AI）
import json, sys
from PIL import Image, ImageDraw, ImageFont
S='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/'; D=S+'datasets/coco_kp/'
P={str(p['id']):p for p in json.load(open(D+'people.json'))}; R={}
for f in ('lite_0','lite_1'): R.update(json.load(open(S+'angle_exp/out/'+f+'.json'))['out'])
rows=[x for x in json.load(open(S+'angle_exp/out/rows_lite.json')) if x['j']=='knee' and x['near'] and x['view'] in('side','oblique') and x['a'] is not None]
rows=[x for x in rows if x['t']<120]; rows.sort(key=lambda x:-(x['a']-x['t'])); print('彎的', len(rows))
a,b=int(sys.argv[1]),int(sys.argv[2]); pick=rows[a:b]; W=300; H=360; cols=6
sheet=Image.new('RGB',(W*cols,H*((len(pick)+cols-1)//cols)),'white'); F=ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',17)
KP='nose left_eye right_eye left_ear right_ear left_shoulder right_shoulder left_elbow right_elbow left_wrist right_wrist left_hip right_hip left_knee right_knee left_ankle right_ankle'.split()
for n,x in enumerate(pick):
    p=P[x['id']]; im=Image.open(D+'img/'+p['file']).convert('RGB'); bx,by,bw,bh=p['bbox']; m=.15
    c=(max(0,bx-bw*m),max(0,by-bh*m),min(p['w'],bx+bw*(1+m)),min(p['h'],by+bh*(1+m))); im=im.crop(tuple(map(int,c))); k=min(W/im.width,(H-26)/im.height); im=im.resize((int(im.width*k),int(im.height*k))); d=ImageDraw.Draw(im)
    g=lambda j:((p['kp'][KP.index(x['s']+'_'+j)*3]-int(c[0]))*k,(p['kp'][KP.index(x['s']+'_'+j)*3+1]-int(c[1]))*k); q=lambda j:((R[x['id']]['pts'][(x['s']+'_'+j).upper()][0]-int(c[0]))*k,(R[x['id']]['pts'][(x['s']+'_'+j).upper()][1]-int(c[1]))*k)
    for f,col in((g,'#00e060'),(q,'#ff8800')):
        d.line([f('shoulder'),f('hip'),f('knee'),f('ankle')],fill=col,width=4)
        for j in('hip','knee','ankle'): u=f(j); d.ellipse((u[0]-5,u[1]-5,u[0]+5,u[1]+5),outline=col,width=3)
    X,Y=(n%cols)*W,(n//cols)*H; sheet.paste(im,(X,Y+26)); ImageDraw.Draw(sheet).text((X+4,Y+3),f"人工 {x['t']:.0f}°　AI {x['a']:.0f}°　{x['view']}",fill='black',font=F)
sheet.save(S+'angle_exp/out/bent_'+sys.argv[1]+'.png'); print(sheet.size)
