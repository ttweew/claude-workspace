import re,sys
for f in sys.argv[1:]:
    t=open(f,encoding='utf8',errors='replace').read()
    ok=len(re.findall(r'^ok \d+',t,re.M)); bad=len(re.findall(r'^not ok \d+',t,re.M)); print('==',f.split('/')[-1],'過',ok,'沒過',bad)
    for m in re.finditer(r"^not ok \d+ - (.*?)\n(.*?)(?=^(?:ok|not ok) |\Z)",t,re.S|re.M):
        body=m.group(2)
        loc=re.search(r"location: '([^']+)'",body); err=re.search(r"error: (?:\|-\n)?(.*?)(?=\n  code:|\n  name:|\n  stack:)",body,re.S); st=re.findall(r"tests/browser/([\w-]+\.(?:test\.)?mjs:\d+)",body)
        print('✗',m.group(1)[:64],'|',loc.group(1).split('/')[-1] if loc else '','| 在',' '.join(dict.fromkeys(st[1:5])))
        print('    ',re.sub(r'\s+',' ',err.group(1))[:240] if err else body[:200])
