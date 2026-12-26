import json,sys,urllib.request,urllib.parse,re,html
seen=set()
for q in sys.argv[1:]:
    u='https://zenodo.org/api/records?'+urllib.parse.urlencode({'q':q,'type':'dataset','size':12,'sort':'bestmatch'})
    try: d=json.load(urllib.request.urlopen(u,timeout=30))
    except Exception as e: print(q,'→',e); continue
    print('##',q,d['hits']['total'])
    for h in d['hits']['hits']:
        if h['id'] in seen: continue
        seen.add(h['id']); m=h['metadata']; size=sum(f.get('size',0) for f in h.get('files',[]))
        print(' ',h['id'],m['title'][:110],'|',(m.get('license') or {}).get('id'),'|',m.get('access_right'),'|',round(size/1e6),'MB','|',m['publication_date'][:4])
