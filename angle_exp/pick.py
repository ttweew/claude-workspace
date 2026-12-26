# COCO val2017 的人工關節點 → 挑「整條腿看得到」的人：python3 -I pick.py <annotations.json> <輸出.json>
#   一側的肩、髖、膝、踝都標了「看得到」（v=2）；人夠大（框高 ≥ 200 像素）；不是一群人（iscrowd=0）
import json, sys, math
src, out = sys.argv[1:3]
d = json.load(open(src)); names = d['categories'][0]['keypoints']; K = {n: i for i, n in enumerate(names)}
img = {i['id']: i for i in d['images']}
def pt(a, n):
    i = K[n] * 3; x, y, v = a['keypoints'][i:i+3]; return (x, y, v)
def ang(a, b, c):
    u = (a[0]-b[0], a[1]-b[1]); w = (c[0]-b[0], c[1]-b[1]); l = math.hypot(*u) * math.hypot(*w)
    return math.degrees(math.acos(max(-1, min(1, (u[0]*w[0]+u[1]*w[1])/l)))) if l else None
people = []
for a in d['annotations']:
    if a['iscrowd'] or a['bbox'][3] < 200: continue
    legs = {}
    for s in ('left', 'right'):
        p = [pt(a, f'{s}_{n}') for n in ('shoulder', 'hip', 'knee', 'ankle')]
        if all(q[2] == 2 for q in p):
            legs[s] = {'knee': ang(p[1], p[2], p[3]), 'hip': ang(p[0], p[1], p[2])}
            e = [pt(a, f'{s}_{n}') for n in ('shoulder', 'elbow', 'wrist')]
            if all(q[2] == 2 for q in e): legs[s]['elbow'] = ang(*e)
    if not legs: continue
    i = img[a['image_id']]
    people.append({'id': a['id'], 'file': i['file_name'], 'w': i['width'], 'h': i['height'], 'bbox': a['bbox'], 'kp': a['keypoints'], 'legs': legs, 'license': i['license']})
json.dump(people, open(out, 'w'))
hs = sorted(p['bbox'][3] for p in people); knees = [l['knee'] for p in people for l in p['legs'].values()]
print(len(people), '個人，', len(knees), '條腿，', len({p['file'] for p in people}), '張照片；框高中位數', round(hs[len(hs)//2]))
print('人工標的膝蓋角度：', {f'{k}–{k+30}': sum(1 for x in knees if k <= x < k+30) for k in range(0, 180, 30)})
