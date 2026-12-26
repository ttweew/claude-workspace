# COCO train2017 → 兩個膝蓋都彎著（人工 50°～120°）的人：python3 -I pick_bent.py <annotations.json> <輸出.json>（規則見 PREREG.md 第二部分）
import json, sys, math
d = json.load(open(sys.argv[1])); names = d['categories'][0]['keypoints']; K = {n: i for i, n in enumerate(names)}; img = {i['id']: i for i in d['images']}
def pt(a, n): i = K[n] * 3; return a['keypoints'][i:i+3]
def ang(a, b, c):
    u = (a[0]-b[0], a[1]-b[1]); w = (c[0]-b[0], c[1]-b[1]); l = math.hypot(*u) * math.hypot(*w)
    return math.degrees(math.acos(max(-1, min(1, (u[0]*w[0]+u[1]*w[1])/l)))) if l else None
out = []
for a in d['annotations']:
    if a['iscrowd'] or a['bbox'][3] < 200: continue
    legs = {s: [pt(a, f'{s}_{n}') for n in ('hip', 'knee', 'ankle')] for s in ('left', 'right')}
    if any(p[2] == 0 for l in legs.values() for p in l) or not any(all(p[2] == 2 for p in l) for l in legs.values()): continue
    if not any(pt(a, f'{s}_shoulder')[2] == 2 for s in legs): continue
    k = [ang(*l) for l in legs.values()]
    if any(v is None or not 50 <= v <= 120 for v in k): continue
    i = img[a['image_id']]
    out.append({'id': a['id'], 'file': i['file_name'], 'w': i['width'], 'h': i['height'], 'bbox': a['bbox'], 'area': a['area'], 'kp': a['keypoints'], 'knees': k})
json.dump(out, open(sys.argv[2], 'w')); print(len(out), '個人、', len({p['file'] for p in out}), '張照片')
