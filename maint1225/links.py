# 文件、頁面裡的連結：指到的檔案、段落（#…）在不在：links.py <專案>
import re,sys,os,html,subprocess
root=sys.argv[1]; files=subprocess.run(['git','-C',root,'ls-files'],capture_output=True,text=True).stdout.split('\n')
have=set(files); ids={}
def slug(t):
    t=re.sub(r'`|\*\*|\*|\[([^\]]*)\]\([^)]*\)',lambda m:m.group(1) or '',t).strip().lower(); t=re.sub(r'[^\w\- \u4e00-\u9fff]','',t); return t.replace(' ','-')
def anchors(f):
    if f in ids: return ids[f]
    s=open(os.path.join(root,f),encoding='utf-8').read(); r=set(re.findall(r'\bid="([^"]+)"',s))
    if f.endswith('.md'):
        n={}
        for h in re.findall(r'^#{1,6} (.+)$',s,re.M):
            k=slug(h); c=n.get(k,0); n[k]=c+1; r.add(k if not c else f'{k}-{c}')
    ids[f]=r; return r
bad=[]; total=0
for f in files:
    if not f.endswith(('.md','.html')) or f.startswith('vendor/'): continue
    s=open(os.path.join(root,f),encoding='utf-8').read(); s2=re.sub(r'```.*?```','',s,flags=re.S) if f.endswith('.md') else s
    links=re.findall(r'\]\(([^)\s]+)\)',s2) if f.endswith('.md') else re.findall(r'\b(?:href|src)="([^"]+)"',s2)
    for l in links:
        l=html.unescape(l)
        m=re.match(r'https://ttweew\.github\.io/claude-workspace/([^?#]*)(?:\?[^#]*)?(#.*)?$',l) or re.match(r'https://github\.com/ttweew/claude-workspace/blob/main/([^?#]*)()(#.*)?$',l)
        if m: path,frag=(m.group(1) or 'index.html'),(m.group(m.lastindex) if m.lastindex and str(m.group(m.lastindex)).startswith('#') else '')
        elif re.match(r'[a-z]+:|//|data:',l): continue
        else:
            path,_,frag=l.partition('#'); path=path.split('?')[0]; frag='#'+frag if frag else ''
            path=os.path.normpath(os.path.join(os.path.dirname(f),path)) if path else f
        total+=1
        if path not in have and not any(x.startswith(path.rstrip('/')+'/') for x in files): bad.append((f,l,'檔案不在')); continue
        if frag and path in have and path.endswith(('.md','.html')) and frag[1:] and frag[1:] not in anchors(path): bad.append((f,l,'段落不在'))
print('檢查',total,'個連結，壞掉',len(bad)); [print(' ',*b) for b in bad[:40]]
