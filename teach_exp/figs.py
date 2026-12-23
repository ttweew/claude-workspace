import json,sys,re
from PIL import Image,ImageDraw,ImageFont
data=json.load(open(sys.argv[1])); ids=sys.argv[3:]; K=1.5
rows=[]
for i in ids:
    d=data[i]; im=Image.new('RGB',(int(240*K)*4,int(180*K)),(24,26,29)); g=ImageDraw.Draw(im)
    for c,cell in enumerate(d['cells']):
        ox=c*240*K; P=lambda q:(ox+q[0]*K,q[1]*K)
        g.rectangle([ox+1,1,ox+240*K-2,180*K-2],outline=(70,70,70)); g.line([P((8,162)),P((232,162))],fill=(130,130,130),width=3)
        for sub in re.findall(r'M([^M]+)',d['props']):
            pts=[tuple(map(float,p.split())) for p in sub.split('L')]; g.line([P(p) for p in pts],fill=(150,156,163),width=6)
        for l in cell['lines']: g.line([P(p) for p in l],fill=(215,242,92),width=9,joint='curve')
        h=P(cell['head']); r=9*K; g.ellipse([h[0]-r,h[1]-r,h[0]+r,h[1]+r],outline=(215,242,92),width=6)
        for q in cell['joints']:
            x,y=P(q); g.ellipse([x-5,y-5,x+5,y+5],fill=(255,255,255))
    g.text((6,4),i,fill=(255,255,255)); rows.append(im)
W=max(r.width for r in rows); H=sum(r.height for r in rows); o=Image.new('RGB',(W,H)); y=0
for r in rows: o.paste(r,(0,y)); y+=r.height
o.save(sys.argv[2])
