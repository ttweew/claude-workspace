import json,glob,re,sys,os
d=sys.argv[1]
for f in sorted(glob.glob(d+'/*.xml')):
    t=open(f,encoding='utf-8').read(); m=re.search(r'<summary[^>]*>(.*?)</summary>',t,re.S); print(os.path.basename(f), re.sub(r'\s+',' ',m.group(1))[:900] if m else t[:200]); print()
for f in sorted(glob.glob(d+'/*.json')):
    try: j=json.load(open(f))
    except Exception as e: print(f,'壞掉',e); continue
    inv=j.get('abstract_inverted_index') or {}
    w=sorted((p,k) for k,v in inv.items() for p in v); print(os.path.basename(f), j.get('title'), j.get('publication_year'), j.get('biblio')); print('  ',' '.join(k for _,k in w)[:700]); print()
