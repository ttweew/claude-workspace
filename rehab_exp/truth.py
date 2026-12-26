# 動捕的 3D 關節（公尺，y 朝上）→ 專案工具讀的 JSON：truth/<影片>.json { joints, frames: [[x,y,z,…]] }，只留髖、膝、踝、肩、肘、手、骨盆、脖子
#   /usr/bin/python3 -I truth.py <datasets/rehab24> <Ex5 Ex6 …>
import numpy as np, json, os, sys, glob
D=sys.argv[1]; J={n.split(':')[1].strip():int(n.split(':')[0]) for n in open(D+'/raw/joints_names.txt') if ':' in n}
KEEP=['LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','Hips','Neck']
os.makedirs(D+'/truth',exist_ok=True)
for ex in sys.argv[2:]:
    for f in sorted(glob.glob(f'{D}/npy3/{ex}/*-30fps.npy')):
        a=np.load(f,allow_pickle=False); assert a.ndim==3 and a.shape[1]==26 and np.allclose(a[...,3],1), f
        q=a[:,[J[k] for k in KEEP],:3].reshape(len(a),-1).round(4)
        assert np.isfinite(q).all(), f
        v=os.path.basename(f).replace('-30fps.npy',''); json.dump({'joints':KEEP,'frames':q.tolist()},open(f'{D}/truth/{v}.json','w'),separators=(',',':')); print(v,len(a),end='；')
print()
