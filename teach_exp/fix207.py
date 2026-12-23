import sys,os
root=sys.argv[1]
def edit(p, pairs):
    p=os.path.join(root,p)
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,s.count(old),old[:90])
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
edit('index.html',[("""<p class="plan-rounds"><label for="planWarm">先暖身 2 分鐘<small>踏步、繞手、踮腳尖、擺腿、半蹲，跟著畫面動一動；15 分鐘內才運動過就不用再暖</small></label><input id="planWarm" type="checkbox"></p>""",
"""<label class="plan-rounds"><span>先暖身 2 分鐘<small>踏步、繞手、踮腳尖、擺腿、半蹲，跟著畫面動一動；15 分鐘內才運動過就不用再暖</small></span><input id="planWarm" type="checkbox"></label>""")])
edit('css/home.css',[(""".plan-rounds label {
    color: var(--text);""",""".plan-rounds label, label.plan-rounds {
    color: var(--text);""")])
p='tests/browser/plan.test.mjs'
s=open(os.path.join(root,p),encoding='utf-8').read()
a="      localStorage.setItem('planPicks', JSON.stringify(['plank', 'lunge']));\n"
assert s.count(a)==1
s=s.replace(a,a+"      localStorage.setItem('planWarm', '0');      // 暖身另外測（teach.test.mjs）\n")
a="          localStorage.setItem('planPicks', ${JSON.stringify(JSON.stringify(Object.keys(goals)))});\n"
assert s.count(a)==1
s=s.replace(a,a+"          localStorage.setItem('planWarm', '0');\n")
open(os.path.join(root,p),'w',encoding='utf-8').write(s)
