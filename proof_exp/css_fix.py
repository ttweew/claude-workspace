import sys
root=sys.argv[1]
def edit(p, pairs):
    p=root+'/'+p
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,s.count(old),old[:90])
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
edit('css/report.css',[
 (""".trial-fig figcaption {
    margin: 0 0 2px;
    font-size: 15px;""",""".trial-fig figcaption {
    margin: 0 0 2px;
    font-size: 16px;"""),
 (".trial-tick { fill: var(--muted); font-size: 11.5px; }",".trial-tick { fill: var(--muted); font-size: 12px; }"),
 (".trial-name { fill: var(--text); font-size: 12.5px; }",".trial-name { fill: var(--text); font-size: 12px; }"),
 ("font-size: 13.5px; font-weight: 700; paint-order: stroke;","font-size: 14px; font-weight: 700; paint-order: stroke;"),
 (""".trial-one:hover path { stroke: var(--text); opacity: 1; }
.trial-one:hover circle { fill: var(--text); opacity: 1; }
""","""@media (hover: hover) {
    .trial-one:hover path { stroke: var(--text); opacity: 1; }
    .trial-one:hover circle { fill: var(--text); opacity: 1; }
}
"""),
])
