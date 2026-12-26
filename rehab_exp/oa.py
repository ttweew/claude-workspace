import json,sys,urllib.request,urllib.parse
for q in sys.argv[1:]:
    d=json.load(urllib.request.urlopen('https://api.openalex.org/works?'+urllib.parse.urlencode({'search':q,'per-page':3}),timeout=40))
    print('##',q)
    for w in d['results']:
        b=w.get('biblio') or {}; src=((w.get('primary_location') or {}).get('source') or {}).get('display_name')
        print('  ',w['title'],'|',w['publication_year'],'|',w.get('doi'),'|',src,'|',b.get('volume'),b.get('issue'),b.get('first_page'),b.get('last_page'),'|',[a['author']['display_name'] for a in w['authorships']][:6],'| 引用',w.get('cited_by_count'))
