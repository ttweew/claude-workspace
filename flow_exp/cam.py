# 虛擬鏡頭：用 MM-Fit 真人影片（CC BY 4.0）做出「從手機旁邊走遠」「走出畫面」的影片，再用真的 MediaPipe 算骨架
#   python3 -I cam.py <mmfit 資料夾> <輸出資料夾> <清單.json> → 印出 ffmpeg 指令（一行一個）
import json, sys, glob, os, shlex
D, OUT, LIST = sys.argv[1:4]
import statistics as st
def info(ex, f):
    d = json.load(open(f)); F = [q['landmarks'] for q in d['frames'] if q['landmarks']]
    med = lambda g: st.median(g(q) for q in F)
    early = [q['landmarks'] for q in d['frames'] if q['landmarks'] and q['t'] < 4000] or F
    return dict(h0=st.median((q[23][0]+q[24][0])/2*1280 for q in early), hx=med(lambda q: (q[23][0]+q[24][0])/2*1280), hy=med(lambda q: (q[23][1]+q[24][1])/2*720), sy=med(lambda q: (q[11][1]+q[12][1])/2*720),
                torso=med(lambda q: (((q[11][0]+q[12][0]-q[23][0]-q[24][0])/2*1280)**2+((q[11][1]+q[12][1]-q[23][1]-q[24][1])/2*720)**2)**.5),
                wide=med(lambda q: (abs(q[11][0]-q[12][0])+abs(q[23][0]-q[24][0]))*1280), seen=len(F)/len(d['frames']))
clips, cmds = [], []
W, H, FPS = 480, 640, 15
def cmd(src, dst, t, vf): return f"nice -n 19 ffmpeg -v error -y -threads 1 -i {shlex.quote(src)} -t {t} -an -vf {shlex.quote(vf)} -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p -threads 1 {shlex.quote(dst)}"
for ex in ('lunges', 'pushups', 'squats'):
    seen = {}
    for f in sorted(glob.glob(D + ('/rec/' if ex == 'pushups' else '/rec2/') + f'w*_{ex}_*_A.json')):
        name = os.path.basename(f)[:-7]; s = name[:3]; src = D + ('/clips/' if ex == 'pushups' else '/clips2/') + name + '.mp4'
        if not os.path.exists(src): continue
        i = info(ex, f); side = i['wide'] / i['torso'] < .55
        # 走遠：側面的弓箭步、伏地挺身，每個人（場次）一段；正面的深蹲也放幾段當對照
        if (ex == 'lunges' and side and seen.get('n', 0) < 12) or (s not in seen and ((ex == 'pushups' and int(s[1:]) % 3 == 0) or (ex == 'squats' and int(s[1:]) % 5 == 0))):
            seen[s] = 1; seen['n'] = seen.get('n', 0) + 1
            for far in (3, 4, 5):
                torso = i['torso'] if ex != 'pushups' else 165     # 趴著的軀幹在畫面上長度不一定，用站著的 165 像素
                k = .4 / far * H / torso                            # 站在 far 公尺外時的縮放（焦距 0.8、軀幹 0.5 公尺）
                cw, ch = int(W / k / 2) * 2, int(H / k / 2) * 2
                px, py = int(2000 - i['h0']), int(2000 - i['hy'])
                # 1 秒在 0.5 公尺，用 (far-0.5)/1.1 秒走過去，之後照原來的影片做
                walk = (far - .5) / 1.1; z = f"{far}/(0.5+min(max(in_time-1,0),{walk:.2f})*1.1)"
                vf = f"fps={FPS},pad=4000:4000:{px}:{py}:color=0x8c8c8c,crop={cw}:{ch},zoompan=z='{z}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2-(zoom-1)*{(i['hy']-i['sy'])/10:.1f}':d=1:s={W}x{H}:fps={FPS}"
                n = f"away{far}_{name}"; clips.append(dict(name=n, kind='away', ex=ex, far=far, walk=walk, start=1 + walk, src=name)); cmds.append(cmd(src, f"{OUT}/{n}.mp4", 24, vf))
        # 走出畫面：站著的深蹲、弓箭步；鏡頭往離人遠的那邊移開（1.2 秒），空的畫面停 4 秒，再移回來
        if ex != 'pushups' and s not in seen.get('out', {}) and i['seen'] > .9:
            seen.setdefault('out', {})[s] = 1
            k = .25 * H / i['torso'] ; cw, ch = int(W / k / 2) * 2, int(H / k / 2) * 2
            room_r, room_l = 1280 - i['hx'], i['hx']; sgn = 1 if room_r > room_l else -1; shift = min(max(room_r, room_l) - 20 - cw / 2 + cw * .0, cw * 1.25)
            x0 = i['hx'] - cw / 2; y0 = min(max(i['hy'] - ch * .5, 0), max(0, 720 - ch)); need = 720 >= ch
            move = f"clip((t-3)/1.2,0,1)-clip((t-8.2)/1.2,0,1)"
            pre = '' if need else f"pad=1280:{ch + 4}:0:{(ch + 4 - 720) // 2}:color=0x8c8c8c,"
            vf = f"fps={FPS},{pre}crop={cw}:{ch}:x='clip({x0:.0f}+{sgn * (max(room_r, room_l) + 0):.0f}*({move}),0,in_w-{cw})':y={int(y0) if need else 0},scale={W}:{H}"
            end = 1280 - cw if sgn > 0 else 0; gone = (end - (i['hx'] + 120)) if sgn > 0 else ((i['hx'] - 120) - (end + cw))
            n = f"out_{name}"; clips.append(dict(name=n, kind='out', ex=ex, gone=round(gone), dir='人往左出去' if sgn > 0 else '人往右出去', src=name)); cmds.append(cmd(src, f"{OUT}/{n}.mp4", 12.5, vf))
json.dump(clips, open(LIST, 'w'), ensure_ascii=False)
print('\n'.join(cmds))
