# 錄製檔的點 → 人所在的範圍（裁切用）；輸出 ffmpeg 的 crop 參數 w:h:x:y
import json, sys
d = json.load(open(sys.argv[1]))
W, H = d['meta']['videoWidth'], d['meta']['videoHeight']
xs, ys = [], []
for f in d['frames']:
    for p in (f.get('landmarks') or []):
        if p and len(p) >= 4 and p[3] >= 0.5:
            xs.append(p[0]); ys.append(p[1])
xs.sort(); ys.sort()
q = lambda a, r: a[min(len(a) - 1, max(0, int(len(a) * r)))]
x0, x1, y0, y1 = q(xs, .01), q(xs, .99), q(ys, .01), q(ys, .99)
mx, my = (x1 - x0) * .25, (y1 - y0) * .12
x0, x1, y0, y1 = max(0, x0 - mx), min(1, x1 + mx), max(0, y0 - my), min(1, y1 + my)
w, h = int((x1 - x0) * W) // 2 * 2, int((y1 - y0) * H) // 2 * 2
print(f"{w}:{h}:{int(x0 * W)}:{int(y0 * H)}")
