# 第二輪打磨 0（12/22）：把樣式表裡零散的字級、圓角、動畫時間、按鈕高度換成固定的幾種
# 鏡頭畫面那一段（工具列、儀表板、面板）的高度留到打磨 2 一起改（位置互相算好的，不能單獨改）
import re, sys
p = sys.argv[1]; t = open(p, encoding='utf-8').read()
CAM = '/* ---------- 鏡頭畫面'; END = '/* 系統設定「減少動態效果」的使用者'
cam0 = t.index(CAM.replace(chr(92), '')) if CAM.replace(chr(92), '') in t else -1; cam1 = t.index(END.replace(chr(92), '')) if cam0 >= 0 else -1
FS = {'11px': '12px', '13px': '14px', '15px': '16px', '17px': '18px', '19px': '18px', '20px': '22px', '26px': '28px'}
RAD = {'10px': '12px', '14px': '12px', '18px': '16px', '22px': '24px', '28px': '24px', '6px': '8px', '3px': '2px'}
KEEP_FS = ('.nav-links a', '.demo-chip text', '.fig-text', '.fig-text2', '.fig-small', '.rep-tick', '.rep-peak')   # 導覽列：老師 10/12 要大字；圖裡的字照圖的比例
out, n = [], dict(fs=0, rad=0, h=0, hover=0)
pos = 0
rule = re.compile(r'([^{}]*)\{([^{}]*)\}')
def strip(s): return re.sub(r'/\*.*?\*/', '', s, flags=re.S)
for m in rule.finditer(t):
    out.append(t[pos:m.start()]); sel, body = m.group(1), m.group(2); s = ' '.join(strip(sel).split()); cam = cam0 < m.start(2) < cam1
    if not any(k in s for k in KEEP_FS):
        def fs(x):
            v = x.group(2)
            if v in FS: n['fs'] += 1; return x.group(1) + FS[v]
            return x.group(0)
        body = re.sub(r'(font-size:\s*)(\d+px)(?=\s*[;}\n/]|$)', fs, body)
    def rad(x):
        v = x.group(2)
        if v in RAD: n['rad'] += 1; return x.group(1) + RAD[v]
        return x.group(0)
    body = re.sub(r'(border-radius:\s*)(\d+px)(?=\s*[;}\n/]|$)', rad, body)
    if not cam:
        def h(x):
            if int(x.group(2)) < 44: n['h'] += 1; return x.group(1) + '44px'
            return x.group(0)
        body = re.sub(r'(min-height:\s*)(\d+)px', h, body)
    # 滑鼠移上去的效果：只給有滑鼠的裝置（包起來）；已經在 @media 裡的那幾條另外處理
    if ':hover' in s and '@media' not in s:
        lead = sel[:len(sel) - len(sel.lstrip())]
        i = sel.rfind('*/'); head, core = (sel[:i + 2], sel[i + 2:]) if i >= 0 else ('', sel)
        core = core.strip('\n'); n['hover'] += 1
        block = core + '{' + body + '}'
        out.append(head + ('\n' if head else lead) + '@media (hover: hover) {\n' + '\n'.join('    ' + l if l.strip() else l for l in block.strip('\n').split('\n')) + '\n}')
    else:
        out.append(sel + '{' + body + '}')
    pos = m.end()
out.append(t[pos:]); t2 = ''.join(out)
open(p, 'w', encoding='utf-8').write(t2); print(n)
