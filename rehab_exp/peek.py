# 看動捕資料的格式、哪一軸朝上、站直和蹲到底的角度合不合理（只看標準答案，不看網站）
import numpy as np, sys, csv, glob, os
D=sys.argv[1]
J={n.split(':')[1].strip():int(n.split(':')[0]) for n in open(D+'/raw/joints_names.txt') if ':' in n}
a=np.load(D+'/npy3/Ex6/PM_008-30fps.npy',allow_pickle=False); b=np.load(D+'/npy2/Ex6/PM_008-c18-30fps.npy',allow_pickle=False); c=np.load(D+'/npy2/Ex6/PM_008-c17-30fps.npy',allow_pickle=False)
print('3D',a.shape,a.dtype,'2D c18',b.shape,b.dtype)
f=200
for n in ('Hips','Head','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot','LeftToeBase','LeftArm'): print(n.ljust(12),np.round(a[f,J[n]],2),'c17',np.round(c[f,J[n]],1),'c18',np.round(b[f,J[n]],1))
def ang(p,q,r):
    u=p-q; v=r-q; return np.degrees(np.arccos(np.clip((u*v).sum(-1)/np.linalg.norm(u,axis=-1)/np.linalg.norm(v,axis=-1),-1,1)))
rows=[r for r in csv.DictReader(open(D+'/raw/Segmentation.csv',encoding='utf-8-sig'),delimiter=';') if r['exercise_id']=='6']
up=np.abs(a[f,J['Head']]-a[f,J['LeftFoot']]).argmax(); print('朝上的軸',up)
print('影片 第幾下 格 對錯 方向 | 左膝最小 右膝最小 | 開始時左膝 | 大腿離水平 左 右（最低）')
for r in rows[:14]+rows[60:70]:
    x=np.load(D+'/npy3/Ex6/'+r['video_id']+'-30fps.npy',allow_pickle=False); s=slice(int(r['first_frame']),int(r['last_frame'])+1); q=x[s]
    k=[ang(q[:,J[S+'UpLeg']],q[:,J[S+'Leg']],q[:,J[S+'Foot']]) for S in('Left','Right')]
    t=[np.degrees(np.arcsin((q[:,J[S+'UpLeg'],up]-q[:,J[S+'Leg'],up])/np.linalg.norm(q[:,J[S+'UpLeg']]-q[:,J[S+'Leg']],axis=-1))) for S in('Left','Right')]
    print(r['video_id'],r['repetition_number'],r['first_frame'],r['last_frame'],r['correctness'],r['cam17_orientation'],'|',round(k[0].min(),1),round(k[1].min(),1),'|',round(k[0][0],1),'|',round(t[0].min(),1),round(t[1].min(),1))
