import sys,json,urllib.request,urllib.parse
for q in sys.argv[1:]:
    u='https://api.openalex.org/works?per-page=5&select=title,publication_year,doi,ids,cited_by_count,primary_location&search='+urllib.parse.quote(q)
    try: d=json.load(urllib.request.urlopen(u,timeout=25))
    except Exception as e: print('##',q,e); continue
    print('##',q)
    for w in d['results']:
        s=((w.get('primary_location') or {}).get('source') or {}).get('display_name')
        print('  ',w['publication_year'],'|',(w['title'] or '')[:120],'|',s,'|',(w.get('doi') or '').replace('https://doi.org/',''),'|',(w['ids'].get('pmcid') or '').split('/')[-1],'| cited',w['cited_by_count'])
