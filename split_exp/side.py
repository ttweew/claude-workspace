import re,sys
S='/tmp/claude-0/-home-user-claude-workspace/06177a5d-45ba-5b18-b395-0fd8d80e2079/scratchpad/split_exp/'
def rd(n): return [l.rstrip('\n') for l in open(S+f'eval_{n}.txt',encoding='utf-8')][2:]
def short(l):
    m=re.search(r'自己開始數對的\s+(\d+)\s+先認錯 (\{.*?\}).*?數到 (\d+/\d+)\s+次數一樣 (\d+)',l)
    if m: return f'{m[1]}組 {m[3]} 全對{m[4]} 錯{m[2]}'
    m=re.search(r'換掉 (\d+) 段 (.*)',l)
    if m: return f'換掉{m[1]} {m[2]}'
    m=re.match(r'(EC3D|ALEX) \w+ (\S+) (.*)',l)
    if m: return m[2]
    m=re.search(r'先認成別的 (\{.*?\})',l)
    return m[1] if m else ''
for z in zip(*[rd(n) for n in sys.argv[1:]]): print((z[0][:20]).ljust(22),'｜',' ｜ '.join(short(x) for x in z))
