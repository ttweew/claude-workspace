# 完整回歸的結果和基準比：python3 -I reg_cmp.py <基準 reg_r22.txt> <這次>
#   以前只比「摘要行、段落、PASS 數、擋鬼點那段」，labels_test 從 12/22 起每次都逾時，跑到第 48 次才看到（12/28）。
#   現在每一段再看兩件事：行數和基準一樣、沒有基準沒有的錯誤訊息
import re, sys, hashlib
SUM = re.compile(r'ALL PASS|ALLOK|ALL OK|SOME|^FAIL|通過 \|')
ERR = re.compile(r'Traceback \(most|(?:^|[\s.])[A-Za-z]*Error: |^有差異')
GHOST = {'8344fe5fe40668c8ea81b9739ac47348'}          # CLAUDE.md「完整回歸測試」，改了演算法要一起改
MORE = {'新測試': 2}                                    # #202 起擋鬼點那一段多兩行（同一份 CLAUDE.md 有寫）
LESS = {'專案內測試': 1}                                 # 基準最後多一行「exit 0」，是當時的外殼印的

def read(f): return open(f, encoding='utf-8', errors='replace').read().split('\n')
def sections(lines):
    out, key = {}, None
    for l in lines:
        if l.startswith('==='): key = l[4:].strip(); out[key] = []
        elif key is not None: out[key].append(l)
    return out
base, now = read(sys.argv[1]), read(sys.argv[2])
B, N = sections(base), sections(now)
bad = []
if [l for l in base if SUM.search(l)] != [l for l in now if SUM.search(l)]: bad.append('摘要行不同')
if list(B) != list(N): bad.append(f'段落不同：少了 {[k for k in B if k not in N]}，多了 {[k for k in N if k not in B]}')
for k in B:
    if k not in N: continue
    b, n = [l for l in B[k] if l], [l for l in N[k] if l]
    want = len(b) + MORE.get(k, 0) - LESS.get(k, 0)
    if len(n) != want: bad.append(f'「{k}」{len(n)} 行，應該 {want} 行')
    err = [l for l in n if ERR.search(l)]
    if len(err) > len([l for l in b if ERR.search(l)]): bad.append(f'「{k}」有錯誤訊息：{err[-1].strip()[:140]}')
p, f = sum(l.startswith('PASS') for l in now), sum(l.startswith('FAIL') for l in now)
bp = sum(l.startswith('PASS') for l in base)
if p != bp or f: bad.append(f'PASS {p}（基準 {bp}）、FAIL {f}')
text, on = [], False
for l in now:
    if l.startswith('5,6c5,6'): on = True
    if on: text.append(l)
    if on and '擋鬼點評估差異如上' in l: break
md5 = hashlib.md5(('\n'.join(text) + '\n').encode()).hexdigest()
if md5 not in GHOST: bad.append(f'擋鬼點評估那段的 md5 是 {md5}')
print('和基準一樣：摘要行、段落、每一段的行數、沒有錯誤訊息、PASS %d、FAIL 0、擋鬼點那段' % p if not bad else '沒過：\n  ' + '\n  '.join(bad))
sys.exit(1 if bad else 0)
