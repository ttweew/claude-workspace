import sys,json,urllib.request
for doi in sys.argv[1:]:
    try:
        d=json.load(urllib.request.urlopen('https://api.openalex.org/works/doi:'+doi,timeout=25))
    except Exception as e:
        print('==',doi,e); continue
    b=d.get('biblio') or {}
    print('==',doi,'|',d['title'],'|',d['publication_year'],b.get('volume'),b.get('issue'),b.get('first_page'),b.get('last_page'),'|',(d.get('primary_location') or {}).get('source',{}).get('display_name'),'|',', '.join(a['author']['display_name'] for a in d['authorships'][:8]),'| PMC',d['ids'].get('pmcid'))
    a=d.get('abstract_inverted_index') or {}
    w={}
    for k,v in a.items():
        for i in v: w[i]=k
    print(' '.join(w[i] for i in sorted(w))[:2600])
